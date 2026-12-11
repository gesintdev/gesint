/** Só os dígitos, até `max`. */
export const onlyDigits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

/** CPF com máscara 000.000.000-00 enquanto digita. */
export function maskCpf(value: string): string {
    const d = onlyDigits(value, 11);
    return d
        .replace(/^(\d{3})(\d)/, "$1.$2")
        .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1-$2");
}
