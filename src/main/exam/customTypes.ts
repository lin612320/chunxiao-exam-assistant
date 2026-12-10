import { randomUUID } from 'node:crypto'
import {
  CustomQuestionTypeInputSchema,
  CustomQuestionTypeListSchema,
  type CustomQuestionType,
  type CustomQuestionTypeId,
  type CustomQuestionTypeInput
} from '../../shared/exam'
import { getDb } from '../db'

const SETTINGS_KEY = 'custom_question_types'

export function getCustomQuestionTypes(): CustomQuestionType[] {
  const row = getDb().prepare('SELECT value FROM app_meta WHERE key = ?').get(SETTINGS_KEY) as
    | { value: string }
    | undefined
  if (!row) return []
  const parsed = CustomQuestionTypeListSchema.safeParse(JSON.parse(row.value))
  return parsed.success ? parsed.data : []
}

function save(types: CustomQuestionType[]): void {
  getDb()
    .prepare(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .run(SETTINGS_KEY, JSON.stringify(types))
}

export function setCustomQuestionTypes(types: CustomQuestionType[]): void {
  save(types)
}

export function addCustomQuestionType(input: CustomQuestionTypeInput): CustomQuestionType[] {
  const parsed = CustomQuestionTypeInputSchema.parse(input)
  const current = getCustomQuestionTypes()
  if (current.some((item) => item.name === parsed.name)) throw new Error('已存在同名题型')

  const next = [...current, { id: `custom_${randomUUID()}` as CustomQuestionTypeId, ...parsed }]
  save(next)
  return next
}
