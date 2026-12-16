import { addressService } from "@/modules/client/services/address.service";
import { AppException } from "@/shared/exceptions";
import { digitsOnly } from "@/shared/lib/input/digits";
import { maskSinglePhone } from "@/shared/lib/input/phone";

export type CnpjLookupResult = {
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

const CNPJ_NOT_FOUND_CODE = "ADDRESS_CNPJ_NOT_FOUND";

function isCnpjNotFound(error: unknown): boolean {
    return error instanceof AppException && (error.code === CNPJ_NOT_FOUND_CODE || error.status === 404);
}

/**
 * Consulta o CNPJ pelo admin-backend (`/api/v1/addresses/cnpj`), que chama a BrasilAPI pelo
 * servidor: direto do navegador o endpoint de CNPJ falha por CORS de forma intermitente.
 * Devolve null quando o CNPJ não existe na base pública.
 */
export async function lookupCnpj(cnpj: string): Promise<CnpjLookupResult | null> {
    const digits = digitsOnly(cnpj);
    if (digits.length !== 14) return null;

    try {
        const data = await addressService.findByCnpj(digits);
        return {
            document: data.document,
            name: data.name,
            legalName: data.legalName,
            street: data.street,
            number: data.number,
            complement: data.complement,
            district: data.district,
            city: data.city,
            stateCode: data.stateCode,
            zipCode: data.zipCode,
            contactEmail: data.contactEmail,
            phones: data.phones.map((phone) => maskSinglePhone(phone)).filter(Boolean),
        };
    } catch (err) {
        if (isCnpjNotFound(err)) return null;
        throw err;
    }
}
