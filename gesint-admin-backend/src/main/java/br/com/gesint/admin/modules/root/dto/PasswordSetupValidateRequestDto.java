package br.com.gesint.admin.modules.root.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PasswordSetupValidateRequestDto {

    @NotBlank @Email @Size(max = 200) private String email;
    @NotBlank @Size(max = 12) private String code;
}
