package br.com.gesint.modules.careers.site.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

/** Curriculo precisa ter o conteudo do tipo da extensao. */
class CareersResumeSignatureTest {

    private static MockMultipartFile file(String name, byte[] content) {
        return new MockMultipartFile("resume", name, "application/octet-stream", content);
    }

    @Test
    void aceitaPdfDocxEDocVerdadeiros() {
        assertThat(CareersSiteService.hasDocumentSignature(
                        file("cv.pdf", "%PDF-1.7 ...".getBytes(StandardCharsets.US_ASCII)), "cv.pdf"))
                .isTrue();
        assertThat(CareersSiteService.hasDocumentSignature(
                        file("cv.docx", new byte[] {0x50, 0x4B, 0x03, 0x04, 0, 0}), "cv.docx"))
                .isTrue();
        byte[] ole = {(byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0, (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1};
        assertThat(CareersSiteService.hasDocumentSignature(file("cv.doc", ole), "cv.doc")).isTrue();
    }

    @Test
    void recusaArquivoRenomeado() {
        assertThat(CareersSiteService.hasDocumentSignature(
                        file("cv.pdf", "MZ\u0090\u0000 executavel".getBytes(StandardCharsets.ISO_8859_1)), "cv.pdf"))
                .isFalse();
        assertThat(CareersSiteService.hasDocumentSignature(
                        file("cv.docx", "<html><script>".getBytes(StandardCharsets.US_ASCII)), "cv.docx"))
                .isFalse();
        assertThat(CareersSiteService.hasDocumentSignature(file("cv.pdf", new byte[0]), "cv.pdf")).isFalse();
    }
}
