"use client";

import { InputSelectAutocomplete } from "@/shared/components/ui/input/index";
import { addressService } from "@/shared/services/address.service";

export type StateCityValue = {
    stateId?: string;
    cityId?: string;
};

export type StateCityLabels = {
    stateLabel: string;
    cityLabel: string;
};

type StateCityFieldsProps = {
    value: StateCityValue;
    stateLabel?: string;
    cityLabel?: string;
    disabled?: boolean;
    stateWrapperClassName?: string;
    cityWrapperClassName?: string;
    onChange: (value: Required<StateCityValue>, labels: StateCityLabels) => void;
};

/** UF e cidade do catálogo. Trocar a UF limpa a cidade. */
export function StateCityFields({
    value,
    stateLabel = "",
    cityLabel = "",
    disabled = false,
    stateWrapperClassName,
    cityWrapperClassName,
    onChange,
}: StateCityFieldsProps) {
    const stateId = value.stateId ?? "";
    const cityId = value.cityId ?? "";
    return (
        <>
            <InputSelectAutocomplete
                label="UF"
                value={stateId}
                selectedLabel={stateLabel}
                onSearch={(query, page) => addressService.searchStates(query, page)}
                onValueChange={(next, item) => {
                    const stateChanged = next !== stateId;
                    onChange(
                        { stateId: next, cityId: stateChanged ? "" : cityId },
                        { stateLabel: item?.label ?? "", cityLabel: stateChanged ? "" : cityLabel },
                    );
                }}
                remoteMinChars={0}
                disabled={disabled}
                wrapperClassName={stateWrapperClassName}
            />
            <InputSelectAutocomplete
                label="Cidade"
                value={cityId}
                selectedLabel={cityLabel}
                onSearch={(query, page) => addressService.searchCities(stateId, query, page)}
                onValueChange={(next, item) => {
                    onChange({ stateId, cityId: next }, { stateLabel, cityLabel: item?.label ?? "" });
                }}
                remoteMinChars={0}
                disabled={disabled || !stateId}
                wrapperClassName={cityWrapperClassName}
            />
        </>
    );
}
