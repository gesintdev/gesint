package br.com.gesint.admin.modules.root.service;

import br.com.gesint.admin.modules.root.dto.ForgotPasswordRequestDto;
import br.com.gesint.admin.modules.root.dto.LoginRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupValidateRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupValidateResponseDto;
import br.com.gesint.admin.modules.root.dto.RefreshTokenRequestDto;
import br.com.gesint.admin.modules.root.dto.TokenResponseDto;

public interface IAuthService {

    TokenResponseDto login(LoginRequestDto request);

    TokenResponseDto refresh(RefreshTokenRequestDto request);

    /** Revoga o refresh token no logout. Token inválido ou já revogado é ignorado. */
    void logout(RefreshTokenRequestDto request);

    /** Falha com código de sessão encerrada se o refresh token não vale mais. Não renova nada. */
    void assertRefreshSessionActive(RefreshTokenRequestDto request);

    PasswordSetupValidateResponseDto validatePasswordSetupToken(PasswordSetupValidateRequestDto request);

    void setupPassword(PasswordSetupRequestDto request);

    void forgotPassword(ForgotPasswordRequestDto request);
}
