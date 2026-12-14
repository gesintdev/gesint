package br.com.gesint.modules.collaboratorportal.dp.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import lombok.Builder;
import lombok.Getter;

/** Documento que o colaborador pode baixar no portal. */
@Getter
@Builder
public class CollaboratorPortalDocumentResponseDto {

    /** Holerite: id do holerite. Arquivo da admissao: id do vinculo do arquivo. */
    private final UUID id;
    private final CollaboratorPortalDocumentKindEnum kind;
    private final String title;
    /** Competencia do holerite (primeiro dia do mes de referencia da folha). */
    private final LocalDate referenceDate;
    private final BigDecimal netAmount;
    private final String contentType;
    /** Quando ficou disponivel: folha fechada ou arquivo anexado. */
    private final OffsetDateTime availableAt;
}
