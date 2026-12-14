package br.com.gesint.modules.cfg.access.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.entity.DataScopeEnum;
import br.com.gesint.modules.cfg.access.actingprofile.repository.ActingProfileRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.entity.UserActingProfileAssignment;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.repository.UserActingProfileAssignmentRepository;

@ExtendWith(MockitoExtension.class)
class DataScopeResolverTest {

    @Mock
    private UserActingProfileAssignmentRepository assignmentRepository;

    @Mock
    private ActingProfileRepository actingProfileRepository;

    @Mock
    private AppUserRepository appUserRepository;

    @Mock
    private AdmissionProcessRepository admissionProcessRepository;

    @Mock
    private AccessScopePolicy accessScopePolicy;

    @InjectMocks
    private DataScopeResolver resolver;

    private final UUID userId = UUID.fromString("11111111-1111-4111-8111-111111111111");
    private final UUID collaboratorId = UUID.fromString("22222222-2222-4222-8222-222222222222");
    private final UUID branchId = UUID.fromString("aaaaaaaa-0001-4000-8000-000000000001");
    private final UUID otherBranchId = UUID.fromString("aaaaaaaa-0002-4000-8000-000000000002");
    private final UUID departmentId = UUID.fromString("dddddddd-0001-4000-8000-000000000001");
    private final UUID oldDepartmentId = UUID.fromString("dddddddd-0002-4000-8000-000000000002");

    @BeforeEach
    void setUp() {
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest()));
        BranchContextHolder.set(branchId);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId, null, List.of()));
        lenient().when(appUserRepository.findById(userId))
                .thenReturn(Optional.of(AppUser.builder().collaboratorId(collaboratorId).build()));
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
        BranchContextHolder.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void departmentScopeRestrictsToTheAdmissionDepartment() {
        givenAssignments(assignment(branchId, DataScopeEnum.DEPARTMENT));
        givenAdmissions(admission(departmentId, AdmissionStatusEnum.COMPLETED, LocalDate.of(2026, 3, 1)));

        assertThat(resolver.departmentRestriction()).contains(departmentId);
    }

    @Test
    void latestCompletedAdmissionWinsOverOlderOne() {
        givenAssignments(assignment(branchId, DataScopeEnum.DEPARTMENT));
        givenAdmissions(
                admission(oldDepartmentId, AdmissionStatusEnum.COMPLETED, LocalDate.of(2024, 1, 1)),
                admission(departmentId, AdmissionStatusEnum.COMPLETED, LocalDate.of(2026, 3, 1)),
                admission(oldDepartmentId, AdmissionStatusEnum.CANCELLED, LocalDate.of(2026, 9, 1)));

        assertThat(resolver.departmentRestriction()).contains(departmentId);
    }

    @Test
    void broaderScopeInTheActiveBranchWins() {
        givenAssignments(
                assignment(branchId, DataScopeEnum.DEPARTMENT),
                assignment(null, DataScopeEnum.ALL));

        assertThat(resolver.departmentRestriction()).isEmpty();
    }

    @Test
    void departmentProfileFromAnotherBranchDoesNotRestrict() {
        givenAssignments(assignment(otherBranchId, DataScopeEnum.DEPARTMENT));

        assertThat(resolver.departmentRestriction()).isEmpty();
    }

    @Test
    void departmentScopeWithoutAdmissionSeesNoOne() {
        givenAssignments(assignment(branchId, DataScopeEnum.DEPARTMENT));
        givenAdmissions();

        assertThat(resolver.departmentRestriction()).contains(DataScopeResolver.NO_DEPARTMENT);
    }

    @Test
    void unrestrictedUserIsNotFiltered() {
        when(accessScopePolicy.isUnrestricted()).thenReturn(true);

        assertThat(resolver.departmentRestriction()).isEmpty();
    }

    @Test
    void resultIsResolvedOncePerRequest() {
        givenAssignments(assignment(branchId, DataScopeEnum.DEPARTMENT));
        givenAdmissions(admission(departmentId, AdmissionStatusEnum.COMPLETED, LocalDate.of(2026, 3, 1)));

        resolver.departmentRestriction();
        resolver.departmentRestriction();

        verify(assignmentRepository, times(1)).findAllByUserId(userId);
    }

    @Test
    void outsideRequestOrBeforeAuthenticationThereIsNoRestriction() {
        SecurityContextHolder.clearContext();
        assertThat(resolver.departmentRestriction()).isEmpty();

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId, null, List.of()));
        RequestContextHolder.resetRequestAttributes();
        assertThat(resolver.departmentRestriction()).isEmpty();
    }

    private void givenAssignments(UserActingProfileAssignment... assignments) {
        when(assignmentRepository.findAllByUserId(userId)).thenReturn(Arrays.asList(assignments));
        lenient().when(actingProfileRepository.findAllById(any())).thenReturn(List.<ActingProfile>of());
    }

    private void givenAdmissions(AdmissionProcess... admissions) {
        when(admissionProcessRepository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED))
                .thenReturn(Arrays.asList(admissions));
    }

    private UserActingProfileAssignment assignment(UUID companyId, DataScopeEnum scope) {
        return UserActingProfileAssignment.builder()
                .userId(userId)
                .actingProfileId(UUID.randomUUID())
                .companyId(companyId)
                .dataScope(scope)
                .build();
    }

    private AdmissionProcess admission(UUID department, AdmissionStatusEnum status, LocalDate start) {
        AdmissionProcess admission = new AdmissionProcess();
        admission.setDepartmentId(department);
        admission.setAdmissionStatus(status);
        admission.setContractStartDate(start);
        return admission;
    }
}
