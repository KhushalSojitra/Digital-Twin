import { mayRunAction } from '../data/permissions'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../auth/AuthContext'
import { postTicketTypeAction } from '../auth/authApi'
import { STATUS_LABEL, TYPE_LABEL, type Ticket } from '../data/tickets'
import {
  BUILT_IN_TICKET_TYPES,
  configToDatabase,
  humanizeTypeKey,
  parseTicketType,
  type TicketTypeConfig,
  type TicketTypeDef,
} from '../data/ticketTypes'
import {
  actionsFrom,
  parseVersion,
  stateOf,
  type WorkflowState,
  type WorkflowTemplate,
  type WorkflowTransition,
  type WorkflowVersion,
} from '../data/workflows'

interface WorkflowValue {
  loading: boolean
  templates: WorkflowTemplate[]
  activeTemplate: WorkflowTemplate | null
  activeVersion: WorkflowVersion | null
  refresh: () => Promise<void>
  /** Every ticket type with the workflow its tickets start on. */
  ticketTypes: TicketTypeDef[]
  /** False until the ticket_types table exists in the database; types are then read-only built-ins. */
  typesAvailable: boolean
  typeLabel: (typeKey: string) => string
  /**
   * Creates a custom ticket type (typeKey null) with its own workflow, or saves the name and workflow of
   * one. Tickets already created keep the workflow version they started with.
   */
  saveTicketType: (typeKey: string | null, label: string, description: string, config: TicketTypeConfig) => Promise<string>
  deleteTicketType: (typeKey: string) => Promise<void>
  /** Every state defined by any workflow version, active workflow first. Drives tabs and filters. */
  stateOptions: WorkflowState[]
  versionFor: (ticket: Pick<Ticket, 'workflowVersionId'>) => WorkflowVersion | undefined
  /** The workflow's own name for the ticket's current state. */
  stateLabel: (ticket: Pick<Ticket, 'workflowVersionId' | 'workflowState' | 'status'>) => string
  /** Actions the ticket's own workflow version offers from its current state. */
  actionsFor: (ticket: Pick<Ticket, 'workflowVersionId' | 'workflowState'>) => WorkflowTransition[]
  /** Whether `me` may run this action on the ticket (assignee, reporter, manager or approver rules). */
  mayRun: (
    ticket: Pick<Ticket, 'assignee' | 'creator' | 'type' | 'parentTicketId' | 'approvalWorker'>,
    actionId: string,
    me: string,
    parent?: Pick<Ticket, 'assignee' | 'creator'>,
  ) => boolean
}

const WorkflowContext = createContext<WorkflowValue | null>(null)


export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([])
  const [ticketTypes, setTicketTypes] = useState<TicketTypeDef[]>(BUILT_IN_TICKET_TYPES)
  const [typesAvailable, setTypesAvailable] = useState(false)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const [templateResult, versionResult, typeResult] = await Promise.all([
      supabase.from('workflow_templates').select('*').order('created_at', { ascending: true }),
      supabase.from('workflow_versions').select('*').order('version', { ascending: false }),
      supabase.from('ticket_types').select('*').order('created_at', { ascending: true }),
    ])
    if (typeResult.error) {
      console.error('Unable to load ticket types:', typeResult.error.message)
      setTicketTypes(BUILT_IN_TICKET_TYPES)
      setTypesAvailable(false)
    } else {
      const loaded = (typeResult.data ?? []).flatMap((row) => {
        const parsed = parseTicketType(row)
        return parsed ? [parsed] : []
      })
      setTicketTypes([...loaded.filter((type) => type.isSystem), ...loaded.filter((type) => !type.isSystem)])
      setTypesAvailable(true)
    }
    if (templateResult.error) {
      console.error('Unable to load workflow templates:', templateResult.error.message)
      setLoading(false)
      return
    }
    if (versionResult.error) {
      console.error('Unable to load workflow versions:', versionResult.error.message)
      setLoading(false)
      return
    }
    const versions = (versionResult.data ?? []).flatMap((row) => {
      const version = parseVersion(row)
      return version ? [version] : []
    })
    const next = (templateResult.data ?? []).map((row): WorkflowTemplate => ({
      id: String(row.id),
      name: String(row.name),
      description: typeof row.description === 'string' ? row.description : '',
      isSystem: row.is_system === true,
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      versions: versions.filter((version) => version.templateId === row.id),
    }))
    setTemplates(next)
    setLoading(false)
  }, [])

  // Only for a signed-in user: on the sign-in page the read is refused, and it would not run again afterwards.
  const me = useAuth().currentUser?.id
  useEffect(() => {
    if (me) void refresh()
  }, [refresh, me])

  const saveTicketType = useCallback<WorkflowValue['saveTicketType']>(async (typeKey, label, description, config) => {
    let savedKey = typeKey ?? ''
    const flags = configToDatabase(config)
    if (typeKey === null) {
      const data = await postTicketTypeAction({ action: 'create', label, description, config: flags })
      const created = parseTicketType((Array.isArray(data) ? data[0] : data) ?? {})
      savedKey = created?.key ?? ''
    } else {
      await postTicketTypeAction({ action: 'update', key: typeKey, label, description, config: flags })
    }
    await refresh()
    return savedKey
  }, [refresh])

  const deleteTicketType = useCallback(async (typeKey: string) => {
    await postTicketTypeAction({ action: 'delete', key: typeKey })
    await refresh()
  }, [refresh])

  const value = useMemo<WorkflowValue>(() => {
    const versionsById = new Map(templates.flatMap((template) => template.versions).map((version) => [version.id, version]))
    const activeTemplate = templates.find((template) => template.versions.some((version) => version.isActive)) ?? null
    const activeVersion = activeTemplate?.versions.find((version) => version.isActive) ?? null
    const versionFor: WorkflowValue['versionFor'] = (ticket) => (ticket.workflowVersionId ? versionsById.get(ticket.workflowVersionId) : undefined)
    const stateOptions: WorkflowState[] = []
    const seen = new Set<string>()
    const orderedVersions = [
      ...(activeVersion ? [activeVersion] : []),
      ...templates.flatMap((template) => template.versions).filter((version) => version.id !== activeVersion?.id),
    ]
    for (const version of orderedVersions) {
      for (const state of version.definition.states) {
        if (seen.has(state.key)) continue
        seen.add(state.key)
        stateOptions.push(state)
      }
    }
    return {
      loading,
      templates,
      activeTemplate,
      activeVersion,
      stateOptions,
      refresh,
      ticketTypes,
      typesAvailable,
      typeLabel: (typeKey) => ticketTypes.find((type) => type.key === typeKey)?.label ?? TYPE_LABEL[typeKey] ?? humanizeTypeKey(typeKey),
      saveTicketType,
      deleteTicketType,
      versionFor,
      stateLabel: (ticket) => stateOf(versionFor(ticket)?.definition, ticket.workflowState)?.label ?? STATUS_LABEL[ticket.status],
      actionsFor: (ticket) => actionsFrom(versionFor(ticket)?.definition, ticket.workflowState),
      mayRun: (ticket, actionId, me, parent) =>
        mayRunAction(ticket, actionId, me, ticketTypes.find((type) => type.key === ticket.type)?.config, parent),
    }
  }, [templates, loading, refresh, ticketTypes, typesAvailable, saveTicketType, deleteTicketType])

  return <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>
}

export function useWorkflow() {
  const ctx = useContext(WorkflowContext)
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider')
  return ctx
}
