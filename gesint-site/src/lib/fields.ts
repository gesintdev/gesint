const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: string): boolean {
    return EMAIL.test(value.trim());
}

export function digitsOnly(value: string): string {
    return value.replace(/\D/g, "");
}

/** Máscara de telefone do Brasil, igual à do ERP: 10 dígitos fixo, 11 celular. */
export function maskPhone(value: string): string {
    const digits = digitsOnly(value).slice(0, 11);
    if (digits.length === 0) return "";
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function emailError(value: string, required: boolean): string {
    const trimmed = value.trim();
    if (!trimmed) return required ? "Informe um e-mail válido." : "";
    return isEmail(trimmed) ? "" : "Informe um e-mail válido.";
}

export function phoneError(value: string, required: boolean): string {
    const digits = digitsOnly(value);
    if (!digits) return required ? "Informe um telefone com DDD." : "";
    if (digits.length < 10 || digits.length > 11) return "Informe um telefone com DDD.";
    return "";
}
