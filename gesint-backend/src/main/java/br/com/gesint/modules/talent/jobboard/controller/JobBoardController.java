package br.com.gesint.modules.talent.jobboard.controller;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;

import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.modules.careers.page.service.CareersPublicAsset;
import br.com.gesint.modules.careers.site.dto.CareersApplicationRequestDto;
import br.com.gesint.modules.careers.site.dto.CareersApplicationResponseDto;
import br.com.gesint.modules.talent.account.controller.TalentAccountController;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardCompanyDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardJobDetailDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardLocationDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardSearchResultDto;
import br.com.gesint.modules.talent.jobboard.service.JobBoardSearchParams;
import br.com.gesint.modules.talent.jobboard.service.JobBoardService;
import jakarta.validation.Valid;

/**
 * Portal de Vagas do gesint-site. Rotas publicas e de plataforma (sem tenant): o filtro de tenant
 * pula {@code /api/v1/public/talent/}. Nenhuma resposta leva id interno, schema ou dado de candidato.
 */
@RestController
@RequestMapping("/api/v1/public/talent")
public class JobBoardController {

    private final JobBoardService service;

    public JobBoardController(JobBoardService service) {
        this.service = service;
    }

    @GetMapping("/jobs")
    public ResponseEntity<JobBoardSearchResultDto> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String uf,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) List<String> workModality,
            @RequestParam(required = false) List<String> contractType,
            @RequestParam(required = false) List<String> seniorityLevel,
            @RequestParam(required = false) BigDecimal salaryMin,
            @RequestParam(required = false) Boolean withSalary,
            @RequestParam(required = false) Integer postedWithinDays,
            @RequestParam(required = false) Boolean affirmativePcd,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok(service.search(new JobBoardSearchParams(
                q, uf, city, workModality, contractType, seniorityLevel, salaryMin, withSalary, postedWithinDays,
                affirmativePcd, company, sort, page, size)));
    }

    @GetMapping("/jobs/{publicSlug}")
    public ResponseEntity<JobBoardJobDetailDto> findJob(@PathVariable String publicSlug) {
        return ResponseEntity.ok(service.findJob(publicSlug));
    }

    @PostMapping(value = "/jobs/{publicSlug}/applications", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CareersApplicationResponseDto> apply(
            @PathVariable String publicSlug,
            @Valid @RequestPart("data") CareersApplicationRequestDto request,
            @RequestPart(value = "resume", required = false) MultipartFile resume,
            @RequestHeader(value = TalentAccountController.SESSION_HEADER, required = false) String session) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.apply(publicSlug, request, resume, session));
    }

    @GetMapping("/locations")
    public ResponseEntity<List<JobBoardLocationDto>> locations() {
        return ResponseEntity.ok(service.locations());
    }

    @GetMapping("/companies/{companySlug}")
    public ResponseEntity<JobBoardCompanyDto> findCompany(@PathVariable String companySlug) {
        return ResponseEntity.ok(service.findCompany(companySlug));
    }

    @GetMapping("/companies/{companySlug}/logo")
    public ResponseEntity<InputStreamResource> companyLogo(@PathVariable String companySlug) {
        CareersPublicAsset asset = service.openCompanyLogo(companySlug);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(asset.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(6)).cachePublic())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(asset.stream()));
    }
}
