package br.com.gesint.admin.modules.client.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

/** Confirmacao da exclusao fisica: slug digitado e senha do operador logado. */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@ToString(exclude = "password")
public class ClientPurgeRequestDto {

    @NotBlank @Size(max = 100) private String confirmationSlug;

    @NotBlank @Size(max = 200) private String password;
}
