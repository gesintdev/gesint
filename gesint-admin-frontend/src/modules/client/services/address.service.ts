import { apiFetch } from "@/shared/lib/api.client";

export type PostalCodeAddress = {
    zipCode: string;
    street?: string;
    complement?: string;
    district?: string;
    city?: string;
    stateCode?: string;
};

/** Dados públicos do CNPJ (BrasilAPI pelo admin-backend). Telefones só com dígitos. */
export type CnpjLookupResponse = {
    document: string;
    name: string;
    legalName: string;
    street: string;
    number: string;
    complement: string;
    district: string;
    city: string;
    stateCode: string;
    zipCode: string;
    contactEmail: string;
    phones: string[];
};

class AddressService {
    private readonly basePath = "/api/v1/addresses";

    findByPostalCode(postalCode: string): Promise<PostalCodeAddress> {
        return apiFetch<PostalCodeAddress>(`${this.basePath}/postal-code/${postalCode}`);
    }

    findByCnpj(cnpj: string): Promise<CnpjLookupResponse> {
        return apiFetch<CnpjLookupResponse>(`${this.basePath}/cnpj/${cnpj}`);
    }
}

export const addressService = new AddressService();
