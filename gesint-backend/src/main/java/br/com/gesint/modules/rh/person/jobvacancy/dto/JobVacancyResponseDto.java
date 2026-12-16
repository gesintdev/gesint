package br.com.gesint.modules.rh.person.jobvacancy.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancyContractTypeEnum;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancySeniorityEnum;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancyWorkModalityEnum;

@Getter
@Builder
public class JobVacancyResponseDto {
    private final UUID id;
    private final Integer code;
    private final StatusEnum status;
    private final UUID jobPositionId;
    private final String jobTitle;
    private final Integer positionsCount;
    private final String description;
    private final String activities;
    private final String assignments;
    private final String requirements;
    private final List<String> requirementItems;
    private final String benefits;
    private final String department;
    private final String location;
    private final JobVacancyWorkModalityEnum workModality;
    private final JobVacancyContractTypeEnum contractType;
    private final String workSchedule;
    private final JobVacancySeniorityEnum seniorityLevel;
    private final BigDecimal salary;
    private final BigDecimal salaryMax;
    private final LocalDate expectedCompletionDate;
    private final List<String> targetBoards;
    private final String slug;
    @JsonProperty("isPublic")
    private final Boolean isPublic;
    private final OffsetDateTime publishedAt;
    private final UUID recruiterCollaboratorId;
    private final UUID requestingManagerCollaboratorId;
    private final List<UUID> interviewerCollaboratorIds;
    private final Integer candidateReturnSlaBusinessDays;
    @JsonProperty("affirmativePcd")
    private final Boolean affirmativePcd;
    @JsonProperty("publishGoogleJobs")
    private final Boolean publishGoogleJobs;
    @JsonProperty("jobBoard")
    private final Boolean jobBoard;
    private final Boolean confidential;
    private final UUID stateId;
    private final String stateCode;
    private final UUID cityId;
    private final String cityName;
    private final Integer candidateCount;
    private final OffsetDateTime createdAt;
    private final OffsetDateTime updatedAt;
}
