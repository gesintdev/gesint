package br.com.gesint.core.report;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import jakarta.validation.constraints.AssertTrue;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Filtro comum dos relatorios do catalogo: periodo e colaborador, ambos opcionais aqui. Quem
 * exige periodo declara em {@link CatalogReport#requiresPeriod()}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportFilterDto {

    /** Teto do periodo de um relatorio (um ano), para nao travar o servidor. */
    public static final long MAX_DAYS = 366;

    private LocalDate startDate;

    private LocalDate endDate;

    private UUID collaboratorId;

    public boolean hasPeriod() {
        return startDate != null && endDate != null;
    }

    @AssertTrue(message = "Informe a data inicial e a data final")
    public boolean isCompletePeriod() {
        return (startDate == null) == (endDate == null);
    }

    @AssertTrue(message = "A data final deve ser igual ou posterior à data inicial")
    public boolean isValidPeriod() {
        return !hasPeriod() || !endDate.isBefore(startDate);
    }

    @AssertTrue(message = "O período do relatório pode ter no máximo 1 ano")
    public boolean isWithinMaxPeriod() {
        return !hasPeriod() || ChronoUnit.DAYS.between(startDate, endDate) < MAX_DAYS;
    }

    /** Data dentro do periodo (sem periodo, tudo entra). */
    public boolean covers(LocalDate date) {
        return !hasPeriod() || (date != null && !date.isBefore(startDate) && !date.isAfter(endDate));
    }

    /** Intervalo [inicio, fim] cruza o periodo (fim nulo = em aberto). */
    public boolean overlaps(LocalDate start, LocalDate end) {
        if (!hasPeriod()) {
            return true;
        }
        return start != null && !start.isAfter(endDate) && (end == null || !end.isBefore(startDate));
    }

    public boolean matchesCollaborator(UUID id) {
        return collaboratorId == null || collaboratorId.equals(id);
    }
}
