export type KanbanColumnAction = "NONE" | "CREATE_ADMISSION";

export class AdmissionProcessKanbanColumn {
    id!: string;
    code!: number;
    status!: "ACTIVE" | "INACTIVE" | "DELETED";
    columnKey!: string;
    name!: string;
    color?: string | null;
    displayOrder!: number;
    systemColumn?: boolean;
    slaEnabled?: boolean;
    slaBusinessDays?: number;
    interviewColumn?: boolean;
    notifyCandidate?: boolean;
    columnAction?: KanbanColumnAction;
    createdAt?: string;
    updatedAt?: string;
}

export class AdmissionProcessKanbanColumnCreateDto {
    columnKey!: string;
    name!: string;
    color?: string | null;
    displayOrder!: number;
    slaEnabled?: boolean;
    slaBusinessDays?: number;
    interviewColumn?: boolean;
    notifyCandidate?: boolean;
    columnAction?: KanbanColumnAction;
}
