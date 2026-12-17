package br.com.gesint.modules.storage.service;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Tipos de arquivo aceitos no storage (S13), decididos pelos primeiros bytes do arquivo, não pelo content-type que o
 * navegador informa. Devolve o content-type a gravar, ou {@code null} se o arquivo não é aceito.
 *
 * <p>Aceita PDF, imagens, documentos do Office/LibreOffice e texto (TXT, CSV, XML). Recusa executáveis, HTML, SVG,
 * scripts e ZIP solto. Formatos que são ZIP ou OLE por dentro (DOCX, XLS...) só passam com a extensão certa.
 */
public final class StorageFileTypes {

    /** Quantos bytes do início do arquivo bastam para decidir. */
    public static final int SAMPLE_SIZE = 8192;

    public static final String ACCEPTED_LABEL = "PDF, imagem (JPG, PNG, WEBP, GIF, HEIC, BMP, TIFF),"
            + " documento do Office ou LibreOffice, ou texto (TXT, CSV, XML)";

    private static final byte[] PDF = ascii("%PDF-");
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] GIF87 = ascii("GIF87a");
    private static final byte[] GIF89 = ascii("GIF89a");
    private static final byte[] RIFF = ascii("RIFF");
    private static final byte[] WEBP = ascii("WEBP");
    private static final byte[] FTYP = ascii("ftyp");
    private static final byte[] BMP = ascii("BM");
    private static final byte[] TIFF_LE = {'I', 'I', 0x2A, 0x00};
    private static final byte[] TIFF_BE = {'M', 'M', 0x00, 0x2A};
    private static final byte[] ZIP = {'P', 'K', 0x03, 0x04};
    private static final byte[] OLE = {(byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0, (byte) 0xA1, (byte) 0xB1, 0x1A,
        (byte) 0xE1};

    private static final Set<String> HEIF_BRANDS = Set.of("heic", "heix", "hevc", "hevx", "mif1", "msf1", "heif");

    private static final Map<String, String> ZIP_OFFICE = Map.of(
            "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "odt", "application/vnd.oasis.opendocument.text",
            "ods", "application/vnd.oasis.opendocument.spreadsheet",
            "odp", "application/vnd.oasis.opendocument.presentation");

    private static final Map<String, String> OLE_OFFICE = Map.of(
            "doc", "application/msword",
            "xls", "application/vnd.ms-excel",
            "ppt", "application/vnd.ms-powerpoint");

    private static final Map<String, String> TEXT = Map.of(
            "txt", "text/plain",
            "csv", "text/csv",
            "xml", "application/xml");

    /** Marcas de conteúdo que o navegador executaria: texto com isso não é aceito. */
    private static final String[] ACTIVE_MARKUP = {"<html", "<!doctype html", "<script", "<svg", "<iframe", "<body",
        "<head", "<object", "<embed", "javascript:"};

    private StorageFileTypes() {}

    public static String detect(byte[] sample, int length, String filename) {
        byte[] head = Arrays.copyOf(sample, Math.max(0, Math.min(length, sample.length)));
        String ext = extension(filename);

        if (startsWith(head, PDF)) {
            return "application/pdf";
        }
        if (startsWith(head, JPEG)) {
            return "image/jpeg";
        }
        if (startsWith(head, PNG)) {
            return "image/png";
        }
        if (startsWith(head, GIF87) || startsWith(head, GIF89)) {
            return "image/gif";
        }
        if (startsWith(head, RIFF) && regionEquals(head, 8, WEBP)) {
            return "image/webp";
        }
        if (regionEquals(head, 4, FTYP) && head.length >= 12) {
            String brand = new String(head, 8, 4, StandardCharsets.US_ASCII).toLowerCase(Locale.ROOT);
            if (HEIF_BRANDS.contains(brand)) {
                return "image/heic";
            }
        }
        if (startsWith(head, TIFF_LE) || startsWith(head, TIFF_BE)) {
            return "image/tiff";
        }
        if (startsWith(head, BMP) && "bmp".equals(ext)) {
            return "image/bmp";
        }
        if (startsWith(head, ZIP)) {
            return ZIP_OFFICE.get(ext);
        }
        if (startsWith(head, OLE)) {
            return OLE_OFFICE.get(ext);
        }
        if (TEXT.containsKey(ext) && isPlainText(head)) {
            return TEXT.get(ext);
        }
        return null;
    }

    private static boolean isPlainText(byte[] head) {
        if (head.length == 0) {
            return false;
        }
        for (byte b : head) {
            if (b == 0) {
                return false;
            }
        }
        String text = new String(head, StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
        for (String marker : ACTIVE_MARKUP) {
            if (text.contains(marker)) {
                return false;
            }
        }
        return true;
    }

    static String extension(String filename) {
        if (filename == null) {
            return "";
        }
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).trim().toLowerCase(Locale.ROOT);
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        return regionEquals(data, 0, prefix);
    }

    private static boolean regionEquals(byte[] data, int offset, byte[] expected) {
        if (data.length < offset + expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if (data[offset + i] != expected[i]) {
                return false;
            }
        }
        return true;
    }

    private static byte[] ascii(String value) {
        return value.getBytes(StandardCharsets.US_ASCII);
    }
}
