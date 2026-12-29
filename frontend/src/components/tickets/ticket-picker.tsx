import React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";
import { formatUsd } from "@/lib/money";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import type { Tier } from "@/types/types";

type TierWithMaxTickets = Tier & { maximumTickets: number };

type Props = {
    isOpen: boolean;
    onClose: () => void;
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

function TicketPicker({ isOpen, onClose, tiers }: Props) {
    const [state, setState] = React.useState(() =>
        Object.fromEntries(tiers.map((tier) => [tier.id, 0])),
    );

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
                                setState((prev) => ({
                                    ...prev,
                                    [tier.id]: count,
                                }));
                            }}
                        />
                    ))}

                    <Button className={"mt-8 w-full"}>Reserve</Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

export default TicketPicker;
