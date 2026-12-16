package br.com.gesint.modules.collaboratorportal.rh.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.collaboratorportal.rh.dto.CollaboratorPortalProfileResponseDto;
import br.com.gesint.modules.collaboratorportal.rh.service.CollaboratorPortalProfileService;

@RestController
@RequestMapping(CollaboratorPortalSecurity.API_PREFIX + "/me")
public class CollaboratorPortalProfileController {

    private final CollaboratorPortalProfileService profileService;

    public CollaboratorPortalProfileController(CollaboratorPortalProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping("/profile")
    public ResponseEntity<CollaboratorPortalProfileResponseDto> profile() {
        return ResponseEntity.ok(profileService.profile(CollaboratorPortalSecurity.requirePrincipal().collaboratorId()));
    }
}
