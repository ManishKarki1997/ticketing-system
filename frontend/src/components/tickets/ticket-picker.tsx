import React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";
import { formatUsd } from "@/lib/money";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import type { ReserveInput, Tier } from "@/types/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "../ui/toast";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useNavigate } from "react-router";

type TierWithMaxTickets = Tier & { maximumTickets: number };

type Props = {
    isOpen: boolean;
    onClose: () => void;
    eventId: string;
    tiers: TierWithMaxTickets[];
};

function TierPickerInput({
    tier,
    onChange,
    value,
}: {
    tier: TierWithMaxTickets;
    value: number;
    onChange: (value: number) => void;
}) {

    return (
        <div className="flex items-center justify-between gap-4">
            <div className="min-w-32">
                <h2 className="text-lg font-medium">{tier.name}</h2>
                <p>{formatUsd(tier.price_in_cents)}</p>
            </div>
            <div className="flex items-center justify-between gap-4">
                <Button
                    variant="outline"
                    disabled={value === 0}
                    onClick={() => {
                        onChange(value === 0 ? 0 : value - 1);
                    }}
                >
                    -
                </Button>
                <Input
                    min={0}
                    max={tier.maximumTickets}
                    value={value}
                    onChange={(e) =>
                        onChange(
                            Number(e.target.value) >= tier.maximumTickets
                                ? tier.maximumTickets
                                : Number(e.target.value) || 0,
                        )
                    }
                />
                <Button
                    variant="outline"
                    disabled={value >= tier.maximumTickets}
                    onClick={() => {
                        onChange(
                            value >= tier.maximumTickets ? tier.maximumTickets : value + 1,
                        );
                    }}
                >
                    +
                </Button>
            </div>
        </div>
    );
}


function TicketPicker({ isOpen, onClose, tiers, eventId }: Props) {
    const [idempotencyKey, setIdempotencyKey] = React.useState(() => crypto.randomUUID())

    const [state, setState] = React.useState(() =>
        Object.fromEntries(tiers.map((tier) => [tier.id, 0])),
    );

    const { data: user } = useCurrentUser()
    const queryClient = useQueryClient()
    const navigate = useNavigate()

    const hasChosenAtLeastOneTicketQty = Object.keys(state).some(tierId => state[tierId] > 0)


    const reserveMutation = useMutation({
        mutationFn: (input: ReserveInput) => api(`/bookings/reserve`, {
            method: "POST",
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(input)
        }),
        onSettled: () => {
            queryClient.invalidateQueries({
                queryKey: ["events", { eventId }, "tickets"],
            })
        }
    })

    const handleReserve = React.useCallback(async () => {
        if (!user || user === undefined) {
            toast.add({
                type: "error",
                title: "Could not determine user. Please refresh the page or clear local storage"
            })
            return
        }

        if (!hasChosenAtLeastOneTicketQty) {
            toast.add({
                type: "error",
                title: "Please choose at least one ticket quantity from either of the available tiers"
            })
            return
        }

        try {
            const items = Object.entries(state).map(([tierId, quantity]) => ({
                tierId,
                quantity,
            }))
                .filter(item => item.quantity > 0)

            const data = await reserveMutation.mutateAsync({
                idempotencyKey,
                eventId,
                userId: user.id,
                items
            })

            toast.add({
                title: "Tickets Reserved Successfully",
            })

            setIdempotencyKey(crypto.randomUUID())
            navigate(`/bookings/${(data as { data: { id: string } })?.data?.id}`)
        } catch (error) {
            console.log("error", error)
            toast.add({
                type: "error",
                title: "Couldn't reserve ticket",
                description: error instanceof Error ? error.message : "Something went wrong",
            })
        }
    }, [eventId, hasChosenAtLeastOneTicketQty, idempotencyKey, navigate, reserveMutation, state, user])


    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Reserve Ticket</SheetTitle>
                </SheetHeader>

                <div className="space-y-6 px-6">
                    {tiers.map((tier) => (
                        <TierPickerInput
                            key={tier.id}
                            tier={tier}
                            value={state[tier.id]}
                            onChange={(count) => {
                                setIdempotencyKey(crypto.randomUUID())
                                setState((prev) => ({
                                    ...prev,
                                    [tier.id]: count,
                                }));
                            }}
                        />
                    ))}

                    <Button
                        disabled={!hasChosenAtLeastOneTicketQty || reserveMutation.isPending}
                        className={"mt-8 w-full"}
                        onClick={() => {
                            handleReserve()
                        }}
                    >Reserve</Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

export default TicketPicker;
