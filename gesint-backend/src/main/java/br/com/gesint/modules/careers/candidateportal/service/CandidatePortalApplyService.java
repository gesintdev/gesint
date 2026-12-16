package br.com.gesint.modules.careers.candidateportal.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.careers.candidateportal.entity.CandidateAccount;
import br.com.gesint.modules.careers.candidateportal.exception.CandidatePortalException;
import br.com.gesint.modules.careers.candidateportal.repository.CandidateAccountRepository;
import br.com.gesint.modules.careers.candidateportal.auth.CandidatePortalSecurity;
import br.com.gesint.modules.careers.site.dto.CareersApplicationRequestDto;
import br.com.gesint.modules.careers.site.dto.CareersApplicationResponseDto;
import br.com.gesint.modules.careers.site.service.CareersSiteService;

/**
 * Candidatura pela pagina de carreiras da empresa, so com conta. O e-mail da candidatura e sempre o da conta, e a
 * conta precisa ter o e-mail confirmado (Google ou conta Gesint): ninguem se candidata com o e-mail de outra pessoa.
 */
@Service
public class CandidatePortalApplyService {

    private final CandidateAccountRepository accountRepository;
    private final CareersSiteService careersSiteService;

    public CandidatePortalApplyService(
            CandidateAccountRepository accountRepository, CareersSiteService careersSiteService) {
        this.accountRepository = accountRepository;
        this.careersSiteService = careersSiteService;
    }

    public CareersApplicationResponseDto apply(String slug, CareersApplicationRequestDto request, MultipartFile resume) {
        CandidateAccount account = accountRepository
                .findByIdAndStatusNot(CandidatePortalSecurity.requireAccountId(), StatusEnum.DELETED)
                .orElseThrow(CandidatePortalException::unauthorized);
        if (!account.isEmailVerified()) {
            throw CandidatePortalException.emailNotVerified();
        }
        request.setEmail(account.getEmail());
        return careersSiteService.apply(slug, request, resume);
    }
}
