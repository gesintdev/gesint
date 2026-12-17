/** Limite alinhado ao backend (`gesint.storage.max-file-size`). */
export const STORAGE_MAX_FILE_BYTES = 25 * 1024 * 1024;

export function formatStorageMaxFileSize(): string {
    return "25 MB";
}

export function isStorageFileTooLarge(bytes: number): boolean {
    return bytes > STORAGE_MAX_FILE_BYTES;
}

export function invalidUploadFileMessage(file: File | null | undefined): string | null {
    if (!file || file.size <= 0) {
        return "Arquivo vazio ou inválido. Selecione um arquivo com conteúdo.";
    }
    if (isStorageFileTooLarge(file.size)) {
        return `Arquivo excede o tamanho máximo de ${formatStorageMaxFileSize()}.`;
    }
    return null;
}

/**
 * Tipos aceitos no storage, alinhados ao backend (`StorageFileTypes`, S13). Filtra o seletor de arquivo; quem decide
 * é o backend, pelos primeiros bytes do arquivo.
 */
export const STORAGE_ACCEPTED_FILE_TYPES = [
    ".pdf",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".heic",
    ".heif",
    ".bmp",
    ".tif",
    ".tiff",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".odt",
    ".ods",
    ".odp",
    ".txt",
    ".csv",
    ".xml",
].join(",");
