package br.com.gesint.modules.cfg.access.actingprofile.dto;

import java.util.List;

import lombok.Builder;
import lombok.Getter;

/** Usuarios ainda vinculados ao perfil de atuacao, para avisar antes de excluir. */
@Getter
@Builder
public class ActingProfileUsageDto {

    private final int userCount;
    /** Nomes em ordem alfabetica, no maximo {@code ActingProfileService.USAGE_NAME_LIMIT}. */
    private final List<String> userNames;
}
