"use client";

import Link from "next/link";

import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArchiveBoxXMarkIcon,
  HandRaisedIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";

import { PageHeader } from "@/components/page-header";
import { DeliverySearch } from "@/components/delivery-search";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  PageContainer,
  RadioGroup,
  RadioGroupItem,
  Separator,
  StickyActionBar,
  SummaryCard,
  SummaryCardBody,
  SummaryCardImage,
} from "@/design-system";
import {
  SIZE_LABEL,
  distanceKm,
  formatDistance,
  formatPrice,
} from "@/lib/geo";
import {
  deliverySearchEnabled,
  quoteForDestination,
  type DeliveryQuote,
} from "@/lib/delivery-address";
import { findItem, useStore } from "@/lib/store";
import type { Fulfillment } from "@/lib/types";

export default function CheckoutPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const listings = useStore((s) => s.listings);
  const placeOrder = useStore((s) => s.placeOrder);
  const item = findItem(id, listings);

  const [fulfillment, setFulfillment] = useState<Fulfillment>("delivery");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const confirming = useRef(false);

  if (!item) {
    return (
      <PageContainer width="narrow">
        <PageHeader title="Checkout" />
        <EmptyState
          icon={ArchiveBoxXMarkIcon}
          title="This listing is gone"
          description="It may have been sold or taken down while you were deciding."
          action={
            <Button asChild>
              <Link href="/">Browse items</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const canDeliver = deliverySearchEnabled && item.deliveryAvailable;
  const chosen = canDeliver ? fulfillment : "pickup";
  const currentQuote = quote?.itemId === item.id ? quote : null;
  const fee = chosen === "delivery" ? currentQuote?.fee : 0;
  const total = fee === undefined ? undefined : item.price + fee;
  const kilometres = currentQuote
    ? distanceKm(item.location, currentQuote.destination.coordinates)
    : undefined;
  const action = chosen === "pickup"
    ? `Buy for pickup · ${formatPrice(item.price)}`
    : total === undefined
      ? "Check delivery to continue"
      : `Buy and request delivery · ${formatPrice(total)}`;

  function confirm() {
    if (!item || confirming.current) return;
    if (chosen === "delivery") {
      if (!currentQuote) return;
      const latest = quoteForDestination(item, currentQuote.destination);
      if (!latest || latest.fee !== currentQuote.fee) {
        setQuote(latest);
        setConfirmationMessage(latest
          ? "The delivery fee changed. Review the new total and confirm again."
          : "Delivery is no longer available for this address. Choose another address or pick up instead.");
        return;
      }
    }
    confirming.current = true;
    setSubmitting(true);
    const order = chosen === "delivery" && currentQuote
      ? placeOrder(item, { fulfillment: "delivery", quote: currentQuote })
      : placeOrder(item, { fulfillment: "pickup" });
    if (!order) {
      confirming.current = false;
      setSubmitting(false);
      setConfirmationMessage("Delivery could not be confirmed. Check your address again.");
      setQuote(null);
      return;
    }
    router.push(`/delivery/${order.id}`);
  }

  return (
    <PageContainer width="narrow" className="pb-floating-nav md:pb-10">
      <PageHeader title="Checkout" />

      <div className="flex flex-col gap-8 p-4 md:p-6">
        <SummaryCard>
          <SummaryCardImage
            src={item.images[0]}
            alt={item.title}
            backgroundColor={item.backgroundColor}
          />
          <SummaryCardBody>
            <p className="truncate">{item.title}</p>
            <p className="text-foreground">
              {formatPrice(item.price)}
            </p>
            <p className="text-muted-foreground">
              {item.location.neighborhood}
              {kilometres !== undefined && ` · ${formatDistance(kilometres)}`}
            </p>
          </SummaryCardBody>
        </SummaryCard>

        <RadioGroup
          value={chosen}
          onValueChange={(value) => setFulfillment(value as Fulfillment)}
          aria-label="Fulfillment"
          className="gap-4"
        >
          <FulfillmentOption
            value="delivery"
            icon={TruckIcon}
            title="Delivery"
            description={
              canDeliver
                ? `A neighbor picks it up in ${item.location.neighborhood} and brings it to you. ${SIZE_LABEL[item.size]}.`
                : item.deliveryAvailable
                  ? "Delivery is currently unavailable in this demo."
                  : "This seller isn't offering delivery for this item."
            }
            price={
              canDeliver && currentQuote ? formatPrice(currentQuote.fee) : "—"
            }
            disabled={!canDeliver}
            badge="Pickup exclusive"
          />

          <FulfillmentOption
            value="pickup"
            icon={HandRaisedIcon}
            title="Pick it up myself"
            description={`Arrange a time with ${item.seller.name} and meet in ${item.location.neighborhood}.`}
            price="Free"
          />
        </RadioGroup>

        {canDeliver && (
          <div hidden={chosen !== "delivery"}>
            <DeliverySearch
              key={item.id}
              item={item}
              onQuote={(next) => {
                setConfirmationMessage("");
                setQuote(next);
              }}
            />
          </div>
        )}

        <section className="flex flex-col gap-4">
          <h2 className="text-muted-foreground">
            Summary
          </h2>
          <dl className="flex flex-col gap-2">
            <Row label="Item" value={formatPrice(item.price)} />
            <Row
              label="Delivery"
              value={chosen === "pickup" ? "Free" : fee === undefined ? "Pending address check" : formatPrice(fee)}
            />
            <Separator />
            <div className="flex items-baseline justify-between">
              <dt>Total</dt>
              <dd>
                {total === undefined ? "—" : formatPrice(total)}
              </dd>
            </div>
          </dl>
          <p className="text-muted-foreground">
            Demo checkout. No payment is collected.
          </p>
          {confirmationMessage && <p role="status">{confirmationMessage}</p>}
        </section>

        <div className="hidden md:block">
          <Button
            onClick={confirm}
            disabled={submitting || total === undefined}
            className="w-full"
          >
            {action}
          </Button>
        </div>
      </div>

      <StickyActionBar>
        <Button onClick={confirm} disabled={submitting || total === undefined} className="w-full">
          {action}
        </Button>
      </StickyActionBar>
    </PageContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}

function FulfillmentOption({
  value,
  icon: Icon,
  title,
  description,
  price,
  disabled,
  badge,
}: {
  value: Fulfillment;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  price: string;
  disabled?: boolean;
  badge?: string;
}) {
  const id = `fulfillment-${value}`;
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" data-disabled={disabled} className="gap-4">
        <RadioGroupItem value={value} id={id} disabled={disabled} />
        <FieldContent>
          <FieldTitle className="flex-wrap">
            <Icon className="size-icon text-primary" />
            {title}
            {badge && <Badge variant="condition">{badge}</Badge>}
          </FieldTitle>
          <FieldDescription>{description}</FieldDescription>
        </FieldContent>
        <span className="shrink-0 text-foreground">{price}</span>
      </Field>
    </FieldLabel>
  );
}
