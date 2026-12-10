"use client";

import {useQuery, useQueryClient} from "@tanstack/react-query";
import {useEffect, useRef, useState} from "react";

import {dataImportKeys} from "@/modules/cfg/settings/dataimport/data-import.query";
import type {DataImportEntityType} from "@/modules/cfg/settings/dataimport/dto/data-import.dto";
import {dataImportService} from "@/modules/cfg/settings/dataimport/services/data-import.service";
import {departmentKeys} from "@/modules/dp/organization/department/department.query";
import {jobpositionKeys} from "@/modules/dp/organization/jobposition/jobposition.query";
import {admissionprocessKeys} from "@/modules/rh/person/collaborators/admission/admission.query";
import {CRUD_TAB_LIST, useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useWorkspaceStore} from "@/shared/workspace/workspace.store";
import {useWorkspaceTabOptional} from "@/shared/workspace/WorkspaceTabContext";

/** Sem importação, uma consulta por minuto basta para perceber a trava de outro usuário. */
const IDLE_LOCK_POLL_MS = 60_000;
/** Com importação desta entidade, acompanha o fim para devolver a lista. */
const ACTIVE_LOCK_POLL_MS = 2_000;

function useDocumentVisible() {
    const [visible, setVisible] = useState(
        () => typeof document === "undefined" || document.visibilityState === "visible",
    );

    useEffect(() => {
        const onChange = () => setVisible(document.visibilityState === "visible");
        document.addEventListener("visibilitychange", onChange);
        return () => document.removeEventListener("visibilitychange", onChange);
    }, []);

    return visible;
}

function invalidateEntityList(entityType: DataImportEntityType, queryClient: ReturnType<typeof useQueryClient>) {
    if (entityType === "DEPARTMENT") {
        void queryClient.invalidateQueries({queryKey: departmentKeys.all});
    } else if (entityType === "JOB_POSITION") {
        void queryClient.invalidateQueries({queryKey: jobpositionKeys.all});
    } else {
        void queryClient.invalidateQueries({queryKey: admissionprocessKeys.all});
    }
}

export function useEntityImportLock(entityType: DataImportEntityType) {
    const queryClient = useQueryClient();
    const wasLockedRef = useRef(false);
    const wasWatchingRef = useRef(false);
    const {activeTab} = useCrudScreen();
    const workspaceTab = useWorkspaceTabOptional();
    const activeWorkspaceTabId = useWorkspaceStore((state) => state.activeTabId);
    const documentVisible = useDocumentVisible();
    const workspaceVisible = !workspaceTab || workspaceTab.tab.id === activeWorkspaceTabId;
    const watching = documentVisible && workspaceVisible && activeTab === CRUD_TAB_LIST;

    const query = useQuery({
        queryKey: dataImportKeys.locks,
        queryFn: () => dataImportService.getActiveLocks(),
        enabled: watching,
        refetchIntervalInBackground: false,
        refetchInterval: (current) => {
            if (!watching) return false;
            const locks = current.state.data ?? [];
            return locks.some((lock) => lock.entityType === entityType) ? ACTIVE_LOCK_POLL_MS : IDLE_LOCK_POLL_MS;
        },
    });

    useEffect(() => {
        const returned = watching && !wasWatchingRef.current && query.isFetched;
        wasWatchingRef.current = watching;
        if (!returned) return;
        void queryClient.invalidateQueries({queryKey: dataImportKeys.locks});
    }, [query.isFetched, queryClient, watching]);

    const lock = (query.data ?? []).find((item) => item.entityType === entityType) ?? null;
    const locked = lock != null;

    useEffect(() => {
        if (wasLockedRef.current && !locked) {
            invalidateEntityList(entityType, queryClient);
            void queryClient.invalidateQueries({queryKey: dataImportKeys.active});
        }
        wasLockedRef.current = locked;
    }, [entityType, locked, queryClient]);

    return {
        locked,
        lock,
        isLoading: query.isLoading,
    };
}
