package br.com.gesint.modules.storage.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

class StorageFileTypesTest {

    private static String detect(byte[] bytes, String name) {
        return StorageFileTypes.detect(bytes, bytes.length, name);
    }

    private static byte[] ascii(String value) {
        return value.getBytes(StandardCharsets.US_ASCII);
    }

    private static byte[] bytes(int... values) {
        byte[] out = new byte[values.length];
        for (int i = 0; i < values.length; i++) {
            out[i] = (byte) values[i];
        }
        return out;
    }

    @Test
    void pdfIsDetectedByContentNotByName() {
        assertThat(detect(ascii("%PDF-1.7\n..."), "atestado.pdf")).isEqualTo("application/pdf");
        assertThat(detect(ascii("%PDF-1.4"), "sem-extensao")).isEqualTo("application/pdf");
    }

    @Test
    void imagesAreDetected() {
        assertThat(detect(bytes(0xFF, 0xD8, 0xFF, 0xE0, 0, 0), "foto.jpg")).isEqualTo("image/jpeg");
        assertThat(detect(bytes(0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A), "a.png")).isEqualTo("image/png");
        assertThat(detect(ascii("GIF89a...."), "a.gif")).isEqualTo("image/gif");
        assertThat(detect(ascii("RIFF\0\0\0\0WEBPVP8 "), "a.webp")).isEqualTo("image/webp");
        assertThat(detect(ascii("\0\0\0\u0018ftypheic\0\0\0\0"), "IMG_0001.HEIC")).isEqualTo("image/heic");
        assertThat(detect(bytes('I', 'I', 0x2A, 0x00, 8, 0), "scan.tif")).isEqualTo("image/tiff");
        assertThat(detect(ascii("BM6\0\0\0"), "scan.bmp")).isEqualTo("image/bmp");
    }

    @Test
    void officeContainersNeedTheRightExtension() {
        byte[] zip = bytes('P', 'K', 3, 4, 20, 0);
        assertThat(detect(zip, "contrato.docx")).isEqualTo(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        assertThat(detect(zip, "Planilha.XLSX")).isEqualTo(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        assertThat(detect(zip, "ficha.odt")).isEqualTo("application/vnd.oasis.opendocument.text");
        assertThat(detect(zip, "pacote.zip")).isNull();
        assertThat(detect(zip, "app.jar")).isNull();

        byte[] ole = bytes(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1);
        assertThat(detect(ole, "antigo.doc")).isEqualTo("application/msword");
        assertThat(detect(ole, "antigo.xls")).isEqualTo("application/vnd.ms-excel");
        assertThat(detect(ole, "instalador.msi")).isNull();
    }

    @Test
    void plainTextNeedsTextExtensionAndNoActiveMarkup() {
        assertThat(detect(ascii("nome;cpf\nAna;000"), "lista.csv")).isEqualTo("text/csv");
        assertThat(detect(ascii("anotacoes"), "nota.txt")).isEqualTo("text/plain");
        assertThat(detect(ascii("<?xml version=\"1.0\"?><eSocial/>"), "evento.xml")).isEqualTo("application/xml");
        assertThat(detect(ascii("<svg onload=alert(1)>"), "x.xml")).isNull();
        assertThat(detect(ascii("<!DOCTYPE html><script>x</script>"), "x.txt")).isNull();
        assertThat(detect(ascii("texto"), "pagina.html")).isNull();
        assertThat(detect(bytes('a', 0, 'b'), "binario.txt")).isNull();
        assertThat(detect(new byte[0], "vazio.txt")).isNull();
    }

    @Test
    void executablesAndRenamedFilesAreRejected() {
        assertThat(detect(bytes('M', 'Z', 0x90, 0), "virus.exe")).isNull();
        assertThat(detect(bytes('M', 'Z', 0x90, 0), "virus.pdf")).isNull();
        assertThat(detect(bytes(0x7F, 'E', 'L', 'F'), "binario.jpg")).isNull();
        assertThat(detect(ascii("BM6\0\0\0"), "nao-e-bmp.txt")).isNull();
    }
}
