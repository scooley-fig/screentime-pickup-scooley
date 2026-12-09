"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import {
  Badge,
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/design-system";
import {
  AddressRequestError,
  DEMO_ADDRESS_QUERY,
  checkDestination,
  lookupAddresses,
  resolveManualAddress,
  type AddressFailure,
  type AddressFields,
  type DeliveryQuote,
  type Destination,
} from "@/lib/delivery-address";
import { useDeliverySelection } from "@/lib/delivery-selection";
import type { Item } from "@/lib/types";
import styles from "./delivery-search.module.css";

type Lookup =
  | { phase: "idle" | "searching" | "required" | "incomplete" | "empty" | "dismissed" }
  | { phase: "matches"; candidates: Destination[] }
  | { phase: "error"; reason: AddressFailure };

type Coverage =
  | { phase: "idle" | "checking" | "available" | "outside" | "unknown" }
  | { phase: "error"; reason: AddressFailure };

const MANUAL_FIELDS = [
  { key: "street", label: "Street address", autoComplete: "address-line1" },
  { key: "unit", label: "Apartment / unit (optional)", autoComplete: "address-line2" },
  { key: "city", label: "City / town", autoComplete: "address-level2" },
  { key: "postalCode", label: "Postal code", autoComplete: "postal-code" },
] as const;

const FAILURE_MESSAGES: Record<AddressFailure, string> = {
  offline: "You’re offline. Reconnect, then try again.",
  timeout: "The address request timed out. Try again.",
  throttled: "Too many requests. Wait a moment, then retry.",
  unavailable: "The address service is unavailable. Try again.",
};
const MIN_QUERY_LENGTH = 2;
const SUGGESTION_DELAY_MS = 250;

function requestFailure(error: unknown): AddressFailure {
  return error instanceof AddressRequestError ? error.reason : "unavailable";
}

export function DeliverySearch({
  item,
  onQuote,
}: {
  item?: Item;
  onQuote?: (quote: DeliveryQuote | null) => void;
}) {
  const id = useId();
  const [{ destination: initialDestination, browseQuery }] = useState(useDeliverySelection.getState);
  const [query, setQuery] = useState(
    initialDestination?.label ?? (item ? "" : browseQuery),
  );
  const [selected, setSelected] = useState(initialDestination);
  const [lookup, setLookup] = useState<Lookup>({ phase: "idle" });
  const [coverage, setCoverage] = useState<Coverage>({
    phase: initialDestination && !item ? "available" : "idle",
  });
  const [manual, setManual] = useState(false);
  const [fields, setFields] = useState<AddressFields>({
    street: "",
    unit: "",
    city: "",
    postalCode: "",
  });
  const [errors, setErrors] = useState<Partial<AddressFields>>({});
  const request = useRef<AbortController | null>(null);
  const suggestionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const composing = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const manualInputs = useRef<Partial<Record<keyof AddressFields, HTMLInputElement | null>>>({});
  const moveFocus = useRef(false);
  const choices = useRef<HTMLUListElement>(null);

  useEffect(() => () => {
    clearTimeout(suggestionTimer.current);
    request.current?.abort();
  }, []);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (manual ? manualInputs.current.street : search.current)?.focus();
  }, [manual]);

  function updateQuery(value: string) {
    setQuery(value);
    if (!item) useDeliverySelection.setState({ browseQuery: value });
  }

  function invalidate() {
    clearTimeout(suggestionTimer.current);
    suggestionTimer.current = undefined;
    request.current?.abort();
    request.current = null;
    setSelected(null);
    setLookup({ phase: "idle" });
    setCoverage({ phase: "idle" });
    useDeliverySelection.setState({ destination: null });
    onQuote?.(null);
  }

  function finish(controller: AbortController) {
    if (request.current === controller) request.current = null;
  }

  async function find(value: string, retry = false) {
    clearTimeout(suggestionTimer.current);
    suggestionTimer.current = undefined;
    if (request.current) return;
    if (!value.trim()) {
      setLookup({ phase: "required" });
      return;
    }
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setLookup({ phase: "incomplete" });
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setLookup({ phase: "searching" });
    try {
      const candidates = await lookupAddresses(value, controller.signal, retry);
      if (controller.signal.aborted) return;
      setLookup(candidates.length ? { phase: "matches", candidates } : { phase: "empty" });
    } catch (error) {
      if (!controller.signal.aborted) setLookup({ phase: "error", reason: requestFailure(error) });
    } finally {
      finish(controller);
    }
  }

  function suggest(value: string) {
    if (item || value.trim().length < MIN_QUERY_LENGTH) return;
    clearTimeout(suggestionTimer.current);
    suggestionTimer.current = setTimeout(() => void find(value), SUGGESTION_DELAY_MS);
  }

  async function check(candidate?: Destination) {
    if (request.current) return;
    if (!candidate) {
      const invalid: Partial<AddressFields> = {};
      if (!fields.street.trim()) invalid.street = "Enter your street address.";
      if (!fields.city.trim()) invalid.city = "Enter your city / town.";
      if (!/^\d{6}$/.test(fields.postalCode.trim())) {
        invalid.postalCode = "Enter a six-digit postal code.";
      }
      setErrors(invalid);
      const first = MANUAL_FIELDS.find(({ key }) => invalid[key]);
      if (first) {
        manualInputs.current[first.key]?.focus();
        return;
      }
    }

    const controller = new AbortController();
    request.current = controller;
    setCoverage({ phase: "checking" });
    try {
      const destination = candidate ?? await resolveManualAddress(fields, controller.signal);
      if (controller.signal.aborted) return;
      if (!destination) {
        setCoverage({ phase: "unknown" });
        return;
      }
      const { decision, quote } = await checkDestination(destination, item, controller.signal);
      if (controller.signal.aborted) return;
      setCoverage({ phase: decision });
      if (decision === "available") {
        setSelected(destination);
        updateQuery(destination.label);
        useDeliverySelection.setState({ destination });
        onQuote?.(quote);
      }
    } catch (error) {
      if (!controller.signal.aborted) setCoverage({ phase: "error", reason: requestFailure(error) });
    } finally {
      finish(controller);
    }
  }

  function switchMode(next: boolean) {
    if (next && selected) setFields(selected);
    invalidate();
    moveFocus.current = true;
    setManual(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (composing.current) return;
    if (coverage.phase === "available" || coverage.phase === "outside") {
      invalidate();
      if (manual) manualInputs.current.street?.focus();
      else search.current?.focus();
    } else if (manual || selected) {
      void check(manual ? undefined : selected ?? undefined);
    } else {
      void find(query, lookup.phase === "error");
    }
  }

  function moveAmongCandidates(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing || composing.current) return;
    const fromSearch = search.current === event.target;
    const fromChoice = choices.current?.contains(event.target as Node);
    if (!fromSearch && !fromChoice) return;
    if (event.key === "Escape" && (
      lookup.phase === "matches" || lookup.phase === "searching" || suggestionTimer.current !== undefined
    )) {
      event.preventDefault();
      invalidate();
      setLookup({ phase: "dismissed" });
      search.current?.focus();
      return;
    }
    if (lookup.phase !== "matches") return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = Array.from(choices.current?.querySelectorAll("button") ?? []);
    const index = buttons.findIndex((button) => button === event.target);
    const next = event.key === "ArrowDown" ? index + 1 : (index < 0 ? 0 : index) - 1;
    event.preventDefault();
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }

  const pending = lookup.phase === "searching" || coverage.phase === "checking";
  const invalidQuery = lookup.phase === "required" || lookup.phase === "incomplete";
  const lookupMessage =
    lookup.phase === "searching" ? "Looking for matching addresses…" :
    lookup.phase === "required" ? "Enter your street address to continue." :
    lookup.phase === "incomplete" ? "Enter at least two characters of the street name or postal code." :
    lookup.phase === "empty" ? "No address found. Check the spelling or enter it manually." :
    lookup.phase === "matches" ? `${lookup.candidates.length} ${lookup.candidates.length === 1 ? "matching address" : "matching addresses"}. Choose an address.` :
    lookup.phase === "error" ? FAILURE_MESSAGES[lookup.reason] :
    "Search by street or postal code.";
  const coverageMessage =
    coverage.phase === "checking" ? "Checking delivery availability…" :
    coverage.phase === "available" ? "Delivery is available for this demo address." :
    coverage.phase === "outside" ? "This address is outside the demo delivery area." :
    coverage.phase === "unknown" ? "Delivery availability is unknown for this address. Try another address." :
    coverage.phase === "error" ? FAILURE_MESSAGES[coverage.reason] :
    selected ? "Address selected. Check delivery availability." : "";
  const action =
    lookup.phase === "searching" ? "Searching…" :
    coverage.phase === "checking" ? "Checking…" :
    coverage.phase === "available" ? "Change" :
    coverage.phase === "outside" ? "Try another" :
    lookup.phase === "error" || coverage.phase === "error" ? "Retry" :
    manual || selected ? "Check delivery" : "Find address";

  return (
    <section
      className={item ? "flex flex-col gap-3" : styles.hero}
      aria-labelledby={`${id}-title`}
    >
      {item ? (
        <>
          <h2 id={`${id}-title`}>Drop-off address</h2>
          <p className="text-muted-foreground">Check delivery for this item using a Bengaluru demo address.</p>
        </>
      ) : (
        <div className="relative flex flex-col items-start">
          <div className={styles.art} aria-hidden="true" />
          <p className={styles.eyebrow}>
            <span aria-hidden="true" className="size-[7px] rounded-full bg-accent" />
            Pickup delivery
          </p>
          <h1 id={`${id}-title`} className={styles.headline}>
            Good finds.<span className="block text-accent">Delivered.</span>
          </h1>
          <p className="relative mt-3">See delivery options for your address.</p>
        </div>
      )}

      <form
        noValidate
        onSubmit={submit}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={(event) => {
          composing.current = false;
          if (event.target === search.current && search.current) {
            suggest(search.current.value);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current)) {
            event.preventDefault();
          }
          moveAmongCandidates(event);
        }}
        className="relative flex flex-col gap-2"
      >
        {manual ? (
          <>
            <h3>Enter address manually</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {MANUAL_FIELDS.map(({ key, label, autoComplete }) => (
                <Field key={key} data-invalid={!!errors[key]} className="gap-1">
                  <FieldLabel htmlFor={`${id}-${key}`}>{label}</FieldLabel>
                  <Input
                    ref={(input) => { manualInputs.current[key] = input; }}
                    id={`${id}-${key}`}
                    value={fields[key]}
                    autoComplete={autoComplete}
                    inputMode={key === "postalCode" ? "numeric" : undefined}
                    required={key !== "unit"}
                    aria-invalid={!!errors[key]}
                    aria-describedby={errors[key] ? `${id}-${key}-error` : undefined}
                    onChange={(event) => {
                      invalidate();
                      setFields({ ...fields, [key]: event.target.value });
                      setErrors({ ...errors, [key]: undefined });
                    }}
                  />
                  {errors[key] && (
                    <FieldError id={`${id}-${key}-error`} className={item ? undefined : "text-accent"}>
                      {errors[key]}
                    </FieldError>
                  )}
                </Field>
              ))}
            </div>
            <Button type="submit" disabled={pending} variant={item ? "default" : "secondary"}>
              {action}
            </Button>
          </>
        ) : (
          <Field data-invalid={invalidQuery} className="gap-2">
            <FieldLabel htmlFor={`${id}-query`}>Delivery address</FieldLabel>
            <div className={styles.controls}>
              <InputGroup className={item ? undefined : styles.searchGroup}>
                <InputGroupAddon aria-hidden="true" className="pl-3">
                  <Image src="/delivery-search/07f11.svg" width={22} height={22} alt="" />
                </InputGroupAddon>
                <InputGroupInput
                  ref={search}
                  id={`${id}-query`}
                  value={query}
                  autoComplete="off"
                  placeholder="Street address"
                  aria-invalid={invalidQuery}
                  aria-describedby={`${id}-status`}
                  aria-controls={lookup.phase === "matches" ? `${id}-choices` : undefined}
                  onChange={(event) => {
                    const value = event.target.value;
                    invalidate();
                    updateQuery(value);
                    if (!composing.current) suggest(value);
                  }}
                />
              </InputGroup>
              <Button
                type="submit"
                disabled={pending}
                variant={item ? "default" : "secondary"}
                className={item ? undefined : styles.heroAction}
              >
                {action}
                {!item && !pending && (
                  <Image src="/delivery-search/b2e66.svg" width={19} height={19} alt="" />
                )}
              </Button>
            </div>
            {lookup.phase === "matches" && (
              <ul
                id={`${id}-choices`}
                ref={choices}
                aria-label="Matching addresses"
                className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
              >
                {lookup.candidates.map((candidate) => (
                  <li key={candidate.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto min-h-control w-full justify-start whitespace-normal text-start wrap-anywhere"
                      onClick={() => {
                        setSelected(candidate);
                        updateQuery(candidate.label);
                        setLookup({ phase: "idle" });
                        search.current?.focus();
                      }}
                    >
                      {candidate.label}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p id={`${id}-status`} role="status" aria-atomic="true" className="min-w-0 flex-1">
            {coverageMessage || (!manual && lookupMessage)}
          </p>
          {manual || (coverage.phase !== "available" && coverage.phase !== "outside") ? (
            <Button
              type="button"
              variant="link"
              className={`min-h-11 px-0 underline ${item ? "" : styles.heroLink}`}
              onClick={() => switchMode(!manual)}
            >
              {manual ? "Back to address search" : "Enter manually"}
            </Button>
          ) : null}
        </div>

        {!manual && selected && (
          <p className="wrap-anywhere">{selected.label}</p>
        )}

        {!manual && !query && lookup.phase === "idle" && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className={item ? undefined : styles.demoBadge}>Demo</Badge>
            <Button
              type="button"
              variant="link"
              className={`min-h-11 px-0 ${item ? "" : styles.heroLink}`}
              onClick={() => {
                updateQuery(DEMO_ADDRESS_QUERY);
                search.current?.focus();
                void find(DEMO_ADDRESS_QUERY);
              }}
            >
              Try “{DEMO_ADDRESS_QUERY}”
              {!item && <Image src="/delivery-search/937dc.svg" width={15} height={19} alt="" />}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
