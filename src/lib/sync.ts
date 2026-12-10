import { supabase, isSupabaseConfigured } from './supabaseClient';
import { joinSelEmotion, splitSelEmotion } from './feelingsWheel';
import type {
  Student,
  Subject,
  Task,
  SubjectProgress,
  HelpPing,
  StudentFeedback,
  SelCheckIn,
  ChessGameRecord,
  QuizStruggle,
  OffscreenReview,
  QuizAttemptRecord,
  BadgeDef,
  BadgeEarn,
  BreakPoolItem,
  QuestionSet,
  CinemaVideo,
  ScratchGame,
  MusicTrack,
  FarmerMarketOffer,
  RotationMode,
  ToolKey,
  ProgressMap,
  ActivityLibraryItem,
  PlanTemplate,
  WeeklyScheduleEntry,
  Assignment,
  LiteracyFocusSet,
  Transaction,
  ArticleAnnotationSet,
  SentenceBuilderResponse,
  ChatMessage,
  Note,
  SavedWhiteboard,
  MarketplaceItem,
  AssignmentCompletionReward,
  WorldObject,
  WallSegment,
  GroundPatch,
  GroundBounds,
  LayoutOverride,
  Focus,
  StudentPet,
  HomeRoomDef,
} from '../types';
import { STARTER_EMOTE_IDS } from './emoteCatalog';
import { STARTER_FONT_IDS, STARTER_COLOR_IDS, STARTER_VOICE_IDS } from './marketplaceSeed';
import { sanitizeGroundBounds } from '../routes/world/townLayout';

// ---------------------------------------------------------------------------
// Row <-> app-shape mapping
// ---------------------------------------------------------------------------
type Row = Record<string, any>;

const rowToStudent = (r: Row): Student => ({
  id: r.id,
  name: r.name,
  avatar: r.avatar,
  streak: r.streak,
  lastCompletedDate: r.last_completed_date,
  streakHidden: r.streak_hidden,
  badgeIds: r.badge_ids ?? [],
  featureToggles: r.feature_toggles ?? {},
  ttsSettings: r.tts_settings ?? { rate: 1, voiceURI: null },
  createdAt: r.created_at,
  customTools: r.custom_tools ?? [],
  coins: r.coins ?? 0,
  savingsGoalLabel: r.savings_goal_label ?? null,
  savingsGoalCents: r.savings_goal_cents ?? null,
  countItOutEnabled: r.count_it_out_enabled ?? false,
  // Grandfather in whatever avatar a student already had before this
  // marketplace system existed, so nobody who already picked an avatar
  // loses access to it.
  ownedAvatarIds: r.owned_avatar_ids && r.owned_avatar_ids.length > 0 ? r.owned_avatar_ids : [r.avatar],
  ownedEmoteIds: r.owned_emote_ids && r.owned_emote_ids.length > 0 ? r.owned_emote_ids : [...STARTER_EMOTE_IDS],
  equippedEmoteId: r.equipped_emote_id ?? null,
  skipTokens: r.skip_tokens ?? 0,
  lastSpinDate: r.last_spin_date ?? null,
  ownedFontIds: r.owned_font_ids && r.owned_font_ids.length > 0 ? r.owned_font_ids : [...STARTER_FONT_IDS],
  equippedFontId: r.equipped_font_id ?? null,
  ownedColorIds: r.owned_color_ids && r.owned_color_ids.length > 0 ? r.owned_color_ids : [...STARTER_COLOR_IDS],
  equippedColorId: r.equipped_color_id ?? null,
  equippedHighlightColorId: r.equipped_highlight_color_id ?? null,
  equippedMarkerColorId: r.equipped_marker_color_id ?? null,
  ownedVoiceIds: r.owned_voice_ids && r.owned_voice_ids.length > 0 ? r.owned_voice_ids : [...STARTER_VOICE_IDS],
  equippedVoiceId: r.equipped_voice_id ?? null,
  ownedPrizeIds: r.owned_prize_ids ?? [],
  ownedHomeItemIds: r.owned_home_item_ids ?? [],
  quizTheme: r.quiz_theme ?? 'standard',
  bonusSpinAvailable: r.bonus_spin_available ?? false,
  worldQuest1MetIds: r.world_quest1_met_ids ?? [],
  favoriteCinemaVideoIds: r.favorite_cinema_video_ids ?? [],
  favoriteScratchGameIds: r.favorite_scratch_game_ids ?? [],
  lastMysteryPackOpenedDate: r.last_mystery_pack_opened_date ?? null,
  worldMoveSensitivity: r.world_move_sensitivity ?? 1,
  worldDpadSide: r.world_dpad_side ?? 'left',
  worldNpcLastTalkDates: r.world_npc_last_talk_dates ?? {},
  worldJokesHeardIds: r.world_jokes_heard_ids ?? [],
  worldTalkRewardCents: r.world_talk_reward_cents ?? 5,
  worldShowArrivalCard: r.world_show_arrival_card ?? true,
  worldShowDeskGlow: r.world_show_desk_glow ?? true,
  islandBuildUnlocked: r.island_build_unlocked ?? false,
  lastSeenChangelogId: r.last_seen_changelog_id ?? undefined,
  worldReduceMotion: r.world_reduce_motion ?? false,
  vehicleSoundEnabled: r.vehicle_sound_enabled ?? true,
  dyslexiaFont: r.dyslexia_font ?? false,
  homeWallColor: r.home_wall_color ?? undefined,
  homeFloorTexture: r.home_floor_texture ?? undefined,
  houseExteriorPath: r.house_exterior_path ?? undefined,
  petCouponRedeemed: r.pet_coupon_redeemed ?? false,
  discoveredPetDefIds: r.discovered_pet_def_ids ?? [],
  shelterDonationsCents: r.shelter_donations_cents ?? 0,
  showSentenceBuildingHints: r.show_sentence_building_hints ?? true,
  showPunctuationTiles: r.show_punctuation_tiles ?? false,
  bakeryQuestionsAnswered: r.bakery_questions_answered ?? 0,
  bakeryLeaderboard: r.bakery_leaderboard ?? [],
  bakeryMilestoneTier: r.bakery_milestone_tier ?? 1,
  bakeryMilestoneCount: r.bakery_milestone_count ?? 0,
  castleDefenseQuestionsAnswered: r.castle_defense_questions_answered ?? 0,
  castleDefenseMilestoneTier: r.castle_defense_milestone_tier ?? 1,
  castleDefenseMilestoneCount: r.castle_defense_milestone_count ?? 0,
  unlockedCharacterIds: r.unlocked_character_ids ?? [],
  equippedCharacterId: r.equipped_character_id ?? null,
  selZoneTools: r.sel_zone_tools ?? undefined,
});

const studentToRow = (s: Student): Row => ({
  id: s.id,
  name: s.name,
  avatar: s.avatar,
  streak: s.streak,
  last_completed_date: s.lastCompletedDate,
  streak_hidden: s.streakHidden,
  badge_ids: s.badgeIds,
  feature_toggles: s.featureToggles,
  tts_settings: s.ttsSettings,
  created_at: s.createdAt,
  custom_tools: s.customTools,
  coins: s.coins,
  savings_goal_label: s.savingsGoalLabel,
  savings_goal_cents: s.savingsGoalCents,
  count_it_out_enabled: s.countItOutEnabled,
  owned_avatar_ids: s.ownedAvatarIds,
  owned_emote_ids: s.ownedEmoteIds,
  equipped_emote_id: s.equippedEmoteId,
  skip_tokens: s.skipTokens,
  last_spin_date: s.lastSpinDate,
  owned_font_ids: s.ownedFontIds,
  equipped_font_id: s.equippedFontId,
  owned_color_ids: s.ownedColorIds,
  equipped_color_id: s.equippedColorId,
  equipped_highlight_color_id: s.equippedHighlightColorId,
  equipped_marker_color_id: s.equippedMarkerColorId,
  owned_voice_ids: s.ownedVoiceIds,
  equipped_voice_id: s.equippedVoiceId,
  owned_prize_ids: s.ownedPrizeIds,
  owned_home_item_ids: s.ownedHomeItemIds,
  quiz_theme: s.quizTheme,
  bonus_spin_available: s.bonusSpinAvailable,
  world_quest1_met_ids: s.worldQuest1MetIds,
  favorite_cinema_video_ids: s.favoriteCinemaVideoIds ?? [],
  favorite_scratch_game_ids: s.favoriteScratchGameIds ?? [],
  last_mystery_pack_opened_date: s.lastMysteryPackOpenedDate ?? null,
  world_move_sensitivity: s.worldMoveSensitivity,
  world_dpad_side: s.worldDpadSide,
  world_npc_last_talk_dates: s.worldNpcLastTalkDates,
  world_jokes_heard_ids: s.worldJokesHeardIds,
  world_talk_reward_cents: s.worldTalkRewardCents,
  world_show_arrival_card: s.worldShowArrivalCard,
  world_show_desk_glow: s.worldShowDeskGlow,
  island_build_unlocked: s.islandBuildUnlocked ?? false,
  last_seen_changelog_id: s.lastSeenChangelogId ?? null,
  world_reduce_motion: s.worldReduceMotion,
  vehicle_sound_enabled: s.vehicleSoundEnabled ?? true,
  dyslexia_font: s.dyslexiaFont,
  home_wall_color: s.homeWallColor ?? null,
  home_floor_texture: s.homeFloorTexture ?? null,
  house_exterior_path: s.houseExteriorPath ?? null,
  pet_coupon_redeemed: s.petCouponRedeemed ?? false,
  discovered_pet_def_ids: s.discoveredPetDefIds ?? [],
  shelter_donations_cents: s.shelterDonationsCents ?? 0,
  show_sentence_building_hints: s.showSentenceBuildingHints ?? true,
  show_punctuation_tiles: s.showPunctuationTiles ?? false,
  bakery_questions_answered: s.bakeryQuestionsAnswered ?? 0,
  bakery_leaderboard: s.bakeryLeaderboard ?? [],
  bakery_milestone_tier: s.bakeryMilestoneTier ?? 1,
  bakery_milestone_count: s.bakeryMilestoneCount ?? 0,
  castle_defense_questions_answered: s.castleDefenseQuestionsAnswered ?? 0,
  castle_defense_milestone_tier: s.castleDefenseMilestoneTier ?? 1,
  castle_defense_milestone_count: s.castleDefenseMilestoneCount ?? 0,
  unlocked_character_ids: s.unlockedCharacterIds ?? [],
  equipped_character_id: s.equippedCharacterId ?? null,
  sel_zone_tools: s.selZoneTools ?? {},
});

const rowToProgress = (r: Row): SubjectProgress => ({
  date: r.date,
  activeIndex: r.active_index,
  completedTaskIds: r.completed_task_ids ?? [],
  skippedTaskIds: r.skipped_task_ids ?? [],
  quizState: r.quiz_state ?? {},
  sessionRitualSeen: r.session_ritual_seen,
  subjectComplete: r.subject_complete,
  completedAt: r.completed_at ?? undefined,
});

const progressToRow = (studentId: string, subject: Subject, p: SubjectProgress): Row => ({
  student_id: studentId,
  subject,
  date: p.date,
  active_index: p.activeIndex,
  completed_task_ids: p.completedTaskIds,
  skipped_task_ids: p.skippedTaskIds,
  quiz_state: p.quizState,
  session_ritual_seen: p.sessionRitualSeen,
  subject_complete: p.subjectComplete,
  completed_at: p.completedAt ?? null,
});

const rowToHelpPing = (r: Row): HelpPing => ({
  id: r.id,
  studentId: r.student_id,
  timestamp: r.occurred_at,
  resolved: r.resolved,
});

const rowToSelCheckIn = (r: Row): SelCheckIn => ({
  id: r.id,
  studentId: r.student_id,
  timestamp: r.occurred_at,
  zone: r.zone,
  ...splitSelEmotion(r.emotion ?? ''),
  toolsUsedLabels: r.tools_used_labels ?? [],
  noteText: r.note_text ?? undefined,
  inboxResolved: r.inbox_resolved ?? false,
  neighborId: r.neighbor_id ?? undefined,
  recheckDueAt: r.recheck_due_at ?? undefined,
  recheckDelayMin: r.recheck_delay_min ?? undefined,
  recheckCompleted: r.recheck_completed ?? false,
  recheckZone: r.recheck_zone ?? undefined,
  recheckEmotion: r.recheck_emotion ?? undefined,
  recheckToolUsedLabel: r.recheck_tool_used_label ?? undefined,
  recheckTimestamp: r.recheck_timestamp ?? undefined,
});
// Style looks (docs/STYLE.md): one row per owner ('teacher' or a student id).
export interface StyleLookRow { ownerId: string; look: unknown; updatedAt: string }
const rowToStyleLook = (r: Row): StyleLookRow => ({ ownerId: r.owner_id, look: r.look, updatedAt: r.updated_at });

const rowToChessGame = (r: Row): ChessGameRecord => ({
  id: r.id,
  studentId: r.student_id,
  playedAt: r.played_at,
  level: r.level,
  result: r.result,
  xp: r.xp ?? 0,
  captured: r.captured ?? [],
  moves: r.moves ?? 0,
});

const chessGameToRow = (g: ChessGameRecord): Row => ({
  id: g.id,
  student_id: g.studentId,
  played_at: g.playedAt,
  level: g.level,
  result: g.result,
  xp: g.xp,
  captured: g.captured,
  moves: g.moves,
});

const selCheckInToRow = (c: SelCheckIn): Row => ({
  id: c.id,
  student_id: c.studentId,
  occurred_at: c.timestamp,
  zone: c.zone,
  emotion: joinSelEmotion(c.emotion, c.energy),
  tools_used_labels: c.toolsUsedLabels,
  note_text: c.noteText ?? null,
  inbox_resolved: c.inboxResolved ?? false,
  neighbor_id: c.neighborId ?? null,
  recheck_due_at: c.recheckDueAt ?? null,
  recheck_delay_min: c.recheckDelayMin ?? null,
  recheck_completed: c.recheckCompleted ?? false,
  recheck_zone: c.recheckZone ?? null,
  recheck_emotion: c.recheckEmotion ?? null,
  recheck_tool_used_label: c.recheckToolUsedLabel ?? null,
  recheck_timestamp: c.recheckTimestamp ?? null,
});

const rowToQuizStruggle = (r: Row): QuizStruggle => ({
  id: r.id,
  studentId: r.student_id,
  subject: r.subject,
  taskId: r.task_id,
  taskTitle: r.task_title,
  questionPrompt: r.question_prompt ?? '',
  timestamp: r.occurred_at,
  resolved: r.resolved,
});
const quizStruggleToRow = (q: QuizStruggle): Row => ({
  id: q.id,
  student_id: q.studentId,
  subject: q.subject,
  task_id: q.taskId,
  task_title: q.taskTitle,
  question_prompt: q.questionPrompt,
  occurred_at: q.timestamp,
  resolved: q.resolved,
});

const rowToStudentFeedback = (r: Row): StudentFeedback => ({
  id: r.id,
  studentId: r.student_id,
  category: r.category,
  subcategoryLabel: r.subcategory_label ?? undefined,
  customLabel: r.custom_label ?? undefined,
  text: r.text ?? '',
  createdAt: r.created_at,
  resolved: r.resolved,
});
const studentFeedbackToRow = (f: StudentFeedback): Row => ({
  id: f.id,
  student_id: f.studentId,
  category: f.category,
  subcategory_label: f.subcategoryLabel ?? null,
  custom_label: f.customLabel ?? null,
  text: f.text,
  created_at: f.createdAt,
  resolved: f.resolved,
});

const rowToOffscreenReview = (r: Row): OffscreenReview => ({
  id: r.id,
  studentId: r.student_id,
  subject: r.subject,
  taskId: r.task_id,
  taskTitle: r.task_title,
  timestamp: r.occurred_at,
  verified: r.verified,
  photoUrl: r.photo_url ?? undefined,
});

const rowToQuizAttempt = (r: Row): QuizAttemptRecord => ({
  id: r.id,
  studentId: r.student_id,
  subject: r.subject,
  taskId: r.task_id,
  taskTitle: r.task_title,
  startedAt: r.started_at,
  completedAt: r.completed_at,
  durationMs: r.duration_ms,
  correctCount: r.correct_count,
  totalCount: r.total_count,
});
const quizAttemptToRow = (a: QuizAttemptRecord): Row => ({
  id: a.id,
  student_id: a.studentId,
  subject: a.subject,
  task_id: a.taskId,
  task_title: a.taskTitle,
  started_at: a.startedAt,
  completed_at: a.completedAt,
  duration_ms: a.durationMs,
  correct_count: a.correctCount,
  total_count: a.totalCount,
});

const rowToBadge = (r: Row): BadgeDef => ({ id: r.id, name: r.name, description: r.description, icon: r.icon, rule: r.rule ?? undefined, rewardCents: r.reward_cents ?? undefined });
const badgeToRow = (b: BadgeDef): Row => ({ id: b.id, name: b.name, description: b.description, icon: b.icon, rule: b.rule ?? null, reward_cents: b.rewardCents ?? null });

const rowToBadgeEarn = (r: Row): BadgeEarn => ({ id: r.id, studentId: r.student_id, badgeId: r.badge_id, date: r.earned_at });

const rowToChatMessage = (r: Row): ChatMessage => ({ id: r.id, studentId: r.student_id, sender: r.sender, text: r.text, createdAt: r.created_at });
const chatMessageToRow = (m: ChatMessage): Row => ({ id: m.id, student_id: m.studentId, sender: m.sender, text: m.text, created_at: m.createdAt });

const rowToNote = (r: Row): Note => ({
  id: r.id,
  studentId: r.student_id,
  title: r.title,
  body: r.body,
  bodyHtml: r.body_html ?? undefined,
  fontId: r.font_id ?? null,
  colorId: r.color_id ?? null,
  highlightColorId: r.highlight_color_id ?? null,
  updatedAt: r.updated_at,
  kind: r.kind === 'journal' ? 'journal' : 'note',
});
const noteToRow = (n: Note): Row => ({
  id: n.id,
  student_id: n.studentId,
  title: n.title,
  body: n.body,
  body_html: n.bodyHtml ?? null,
  kind: n.kind ?? 'note',
  highlight_color_id: n.highlightColorId,
  font_id: n.fontId,
  color_id: n.colorId,
  updated_at: n.updatedAt,
});

const rowToSavedWhiteboard = (r: Row): SavedWhiteboard => ({
  id: r.id,
  studentId: r.student_id,
  name: r.name,
  createdAt: r.created_at,
  placedJson: r.placed_json ?? '[]',
  drawingDataUrl: r.drawing_data_url ?? null,
});
const savedWhiteboardToRow = (w: SavedWhiteboard): Row => ({
  id: w.id,
  student_id: w.studentId,
  name: w.name,
  created_at: w.createdAt,
  placed_json: w.placedJson,
  drawing_data_url: w.drawingDataUrl,
});

const rowToMarketplaceItem = (r: Row): MarketplaceItem => ({
  id: r.id,
  kind: r.kind,
  name: r.name,
  icon: r.icon,
  price: r.price,
  category: r.category,
  tags: r.tags ?? [],
  description: r.description ?? undefined,
  availableFrom: r.available_from ?? null,
  availableUntil: r.available_until ?? null,
  createdAt: r.created_at,
  cssFontFamily: r.css_font_family ?? undefined,
  colorHex: r.color_hex ?? undefined,
  colorUse: r.color_use ?? undefined,
  voicePitch: r.voice_pitch ?? undefined,
  voiceRate: r.voice_rate ?? undefined,
  voiceHints: r.voice_hints ?? undefined,
  // Home items seeded from the interior pack (src/lib/marketplaceExtras.ts) also carry their model in their id.
  modelPath: r.model_path ?? (r.kind === 'furniture' && String(r.id).startsWith('home-') ? `/world/models/interior/${String(r.id).slice(5)}.glb` : undefined),
});
const marketplaceItemToRow = (it: MarketplaceItem): Row => ({
  id: it.id,
  kind: it.kind,
  name: it.name,
  icon: it.icon,
  price: it.price,
  category: it.category,
  tags: it.tags,
  description: it.description ?? null,
  available_from: it.availableFrom ?? null,
  available_until: it.availableUntil ?? null,
  created_at: it.createdAt,
  css_font_family: it.cssFontFamily ?? null,
  color_hex: it.colorHex ?? null,
  color_use: it.colorUse ?? null,
  voice_pitch: it.voicePitch ?? null,
  voice_rate: it.voiceRate ?? null,
  voice_hints: it.voiceHints ?? null,
  model_path: it.modelPath ?? null,
});

// Direct teacher request: every assignment should default to popping a
// bonus wheel spin on completion, not require a teacher to opt in first.
// A student's row genuinely never having this configured and a teacher
// explicitly turning it off both store as a null column (setAssignmentCompletionReward(null)
// is exactly how the "off" checkbox in MarketplaceManager works) — there's
// no way to tell those two states apart today. Defaulting the unset case
// to a spin (rather than null) accepts that a never-touched teacher
// account gets the default they asked for; any FUTURE explicit opt-off
// still writes a real null and is honored from then on.
export const DEFAULT_ASSIGNMENT_COMPLETION_REWARD: AssignmentCompletionReward = { type: 'spin' };
const rowToAppSettings = (r: Row): AssignmentCompletionReward | null => r.assignment_completion_reward ?? DEFAULT_ASSIGNMENT_COMPLETION_REWARD;

const rowToTransaction = (r: Row): Transaction => ({
  id: r.id,
  studentId: r.student_id,
  amountCents: r.amount_cents,
  description: r.description,
  icon: r.icon,
  kind: r.kind,
  createdAt: r.created_at,
  voided: r.voided ?? false,
  needsWants: r.needs_wants ?? undefined,
});

const transactionToRow = (t: Transaction): Row => ({
  id: t.id,
  student_id: t.studentId,
  amount_cents: t.amountCents,
  description: t.description,
  icon: t.icon,
  kind: t.kind,
  created_at: t.createdAt,
  voided: t.voided ?? false,
  needs_wants: t.needsWants ?? null,
});

const rowToWorldObject = (r: Row): WorldObject => ({
  id: r.id,
  modelPath: r.model_path,
  label: r.label,
  customName: r.custom_name ?? undefined,
  role: r.role ?? undefined,
  position: r.position ?? [0, 0, 0],
  rotationY: r.rotation_y ?? 0,
  scale: r.scale ?? 1,
  tintColor: r.tint_color ?? undefined,
  collides: r.collides ?? undefined,
  studentId: r.student_id ?? undefined,
  createdAt: r.created_at,
  status: r.status ?? 'published',
  pendingDelete: r.pending_delete ?? false,
  publishedSnapshot: r.published_snapshot ?? undefined,
  signText: r.sign_text ?? undefined,
  roomId: r.room_id ?? undefined,
  customRoleUrl: r.custom_role_url ?? undefined,
  groupId: r.group_id ?? undefined,
});
const worldObjectToRow = (o: WorldObject): Row => ({
  id: o.id,
  model_path: o.modelPath,
  label: o.label,
  custom_name: o.customName ?? null,
  role: o.role ?? null,
  position: o.position,
  rotation_y: o.rotationY,
  scale: o.scale,
  tint_color: o.tintColor ?? null,
  collides: o.collides ?? null,
  student_id: o.studentId ?? null,
  created_at: o.createdAt,
  status: o.status ?? 'published',
  pending_delete: o.pendingDelete ?? false,
  published_snapshot: o.publishedSnapshot ?? null,
  sign_text: o.signText ?? null,
  room_id: o.roomId ?? null,
  custom_role_url: o.customRoleUrl ?? null,
  group_id: o.groupId ?? null,
});

const rowToWallSegment = (r: Row): WallSegment => ({
  id: r.id,
  x1: r.x1,
  z1: r.z1,
  x2: r.x2,
  z2: r.z2,
  height: r.height ?? 3,
  thickness: r.thickness ?? 0.2,
  color: r.color ?? undefined,
  studentId: r.student_id ?? undefined,
  createdAt: r.created_at,
  status: r.status ?? 'published',
  pendingDelete: r.pending_delete ?? false,
  publishedSnapshot: r.published_snapshot ?? undefined,
});
const wallSegmentToRow = (w: WallSegment): Row => ({
  id: w.id,
  x1: w.x1,
  z1: w.z1,
  x2: w.x2,
  z2: w.z2,
  height: w.height,
  thickness: w.thickness,
  color: w.color ?? null,
  student_id: w.studentId ?? null,
  created_at: w.createdAt,
  status: w.status ?? 'published',
  pending_delete: w.pendingDelete ?? false,
  published_snapshot: w.publishedSnapshot ?? null,
});

const rowToGroundPatch = (r: Row): GroundPatch => ({
  id: r.id,
  x: r.x,
  z: r.z,
  radius: r.radius ?? 3,
  texturePath: r.texture_path,
  createdAt: r.created_at,
});
const groundPatchToRow = (p: GroundPatch): Row => ({
  id: p.id,
  x: p.x,
  z: p.z,
  radius: p.radius,
  texture_path: p.texturePath,
  created_at: p.createdAt,
});

const rowToStudentPet = (r: Row): StudentPet => ({
  id: r.id,
  studentId: r.student_id,
  petDefId: r.pet_def_id,
  customName: r.custom_name ?? '',
  acquiredAt: r.acquired_at,
  following: r.following ?? false,
  trainingProgress: r.training_progress ?? 0,
  food: r.food ?? 100,
  social: r.social ?? 100,
  health: r.health ?? 100,
  tintColor: r.tint_color ?? undefined,
  tricksLearned: r.tricks_learned ?? [],
});
const studentPetToRow = (p: StudentPet): Row => ({
  id: p.id,
  student_id: p.studentId,
  pet_def_id: p.petDefId,
  custom_name: p.customName,
  acquired_at: p.acquiredAt,
  following: p.following,
  training_progress: p.trainingProgress,
  food: p.food,
  social: p.social,
  health: p.health,
  tint_color: p.tintColor ?? null,
  tricks_learned: p.tricksLearned ?? [],
});

const rowToHomeRoom = (r: Row): HomeRoomDef => ({
  id: r.id,
  studentId: r.student_id,
  kind: r.kind,
  name: r.name ?? '',
  wallColor: r.wall_color ?? undefined,
  floorTexture: r.floor_texture ?? undefined,
  createdAt: r.created_at,
});
const homeRoomToRow = (rm: HomeRoomDef): Row => ({
  id: rm.id,
  student_id: rm.studentId,
  kind: rm.kind,
  name: rm.name,
  wall_color: rm.wallColor ?? null,
  floor_texture: rm.floorTexture ?? null,
  created_at: rm.createdAt,
});

const rowToFocus = (r: Row): Focus => ({
  id: r.id,
  subject: r.subject,
  category: r.category ?? '',
  title: r.title,
  detail: r.detail ?? '',
  wordList: r.word_list ?? [],
  durationMode: r.duration_mode ?? 'untilChanged',
  startDate: r.start_date,
  endDate: r.end_date ?? null,
  createdAt: r.created_at,
});
const focusToRow = (f: Focus): Row => ({
  id: f.id,
  subject: f.subject,
  category: f.category,
  title: f.title,
  detail: f.detail,
  word_list: f.wordList,
  duration_mode: f.durationMode,
  start_date: f.startDate,
  end_date: f.endDate,
  created_at: f.createdAt,
});

const annotationKey = (studentId: string, taskId: string, articleIndex: number) => `${studentId}:${taskId}:${articleIndex}`;

const rowToAnnotation = (r: Row): ArticleAnnotationSet => ({
  studentId: r.student_id,
  taskId: r.task_id,
  articleIndex: r.article_index,
  highlights: r.highlights ?? [],
});

const annotationToRow = (a: ArticleAnnotationSet): Row => ({
  id: annotationKey(a.studentId, a.taskId, a.articleIndex),
  student_id: a.studentId,
  task_id: a.taskId,
  article_index: a.articleIndex,
  highlights: a.highlights,
});

const sbResponseKey = (studentId: string, taskId: string) => `${studentId}:${taskId}`;

const rowToSbResponse = (r: Row): SentenceBuilderResponse => ({
  studentId: r.student_id,
  taskId: r.task_id,
  answers: r.answers ?? {},
  updatedAt: r.updated_at,
});

const sbResponseToRow = (a: SentenceBuilderResponse): Row => ({
  id: sbResponseKey(a.studentId, a.taskId),
  student_id: a.studentId,
  task_id: a.taskId,
  answers: a.answers,
  updated_at: a.updatedAt,
});

const rowToBreakPoolItem = (r: Row): BreakPoolItem => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  value: r.value,
  studentId: r.student_id ?? undefined,
});

const rowToQuestionSet = (r: Row): QuestionSet => ({
  id: r.id,
  name: r.name,
  description: r.description ?? undefined,
  subject: r.subject,
  kind: r.kind,
  questions: r.questions ?? [],
  cards: r.cards ?? [],
  createdAt: r.created_at,
  tags: r.tags ?? [],
  isFocus: r.is_focus ?? false,
  focusedAt: r.focused_at ?? undefined,
});

const rowToCinemaVideo = (r: Row): CinemaVideo => ({
  id: r.id,
  title: r.title,
  source: r.source,
  url: r.url,
  coverImageUrl: r.cover_image_url ?? undefined,
  createdAt: r.created_at,
  tags: r.tags ?? [],
  durationSeconds: r.duration_seconds ?? undefined,
});

const rowToScratchGame = (r: Row): ScratchGame => ({
  id: r.id,
  title: r.title,
  projectId: r.project_id,
  createdAt: r.created_at,
  tags: r.tags ?? [],
});

const rowToFarmerMarketOffer = (r: Row): FarmerMarketOffer => ({
  id: r.id,
  studentId: r.student_id,
  kind: r.kind ?? 'catalog',
  offeredItemId: r.offered_item_id,
  wantsItemId: r.wants_item_id ?? undefined,
  wantsPetRarity: r.wants_pet_rarity ?? undefined,
  status: r.status,
  acceptedByStudentId: r.accepted_by_student_id ?? undefined,
  acceptedWithPetId: r.accepted_with_pet_id ?? undefined,
  createdAt: r.created_at,
  respondedAt: r.responded_at ?? undefined,
});

const rowToMusicTrack = (r: Row): MusicTrack => ({
  id: r.id,
  title: r.title,
  url: r.url,
  createdAt: r.created_at,
  tags: r.tags ?? [],
});

const rowToActivity = (r: Row): ActivityLibraryItem => ({
  id: r.id,
  subject: r.subject,
  title: r.title,
  icon: r.icon,
  type: r.type,
  quiz: r.quiz ?? undefined,
  link: r.link ?? undefined,
  offscreen: r.offscreen ?? undefined,
  video: r.video ?? undefined,
  passage: r.passage ?? undefined,
  drill: r.drill ?? undefined,
  wordchain: r.wordchain ?? undefined,
  sentenceEdit: r.sentence_edit ?? undefined,
  customSteps: r.custom_steps ?? undefined,
  referenceLinkUrl: r.reference_link_url ?? undefined,
  referenceLinkLabel: r.reference_link_label ?? undefined,
  studentTitle: r.student_title ?? undefined,
  studentDescription: r.student_description ?? undefined,
  isDaily: r.is_daily ?? false,
  createdAt: r.created_at,
  rewardCents: r.reward_cents ?? undefined,
  reward: r.reward ?? undefined,
  article: r.article ?? undefined,
  sentenceBuilder: r.sentence_builder ?? undefined,
  linkChoice: r.link_choice ?? undefined,
  tags: r.tags ?? [],
});

const activityToRow = (a: ActivityLibraryItem): Row => ({
  id: a.id,
  subject: a.subject,
  title: a.title,
  icon: a.icon,
  type: a.type,
  quiz: a.quiz ?? null,
  link: a.link ?? null,
  offscreen: a.offscreen ?? null,
  video: a.video ?? null,
  passage: a.passage ?? null,
  drill: a.drill ?? null,
  wordchain: a.wordchain ?? null,
  sentence_edit: a.sentenceEdit ?? null,
  custom_steps: a.customSteps ?? null,
  reference_link_url: a.referenceLinkUrl ?? null,
  reference_link_label: a.referenceLinkLabel ?? null,
  // Back since Build Queue 276 (she ran the SQL 2026-10-20); see upsertOptional.
  student_title: a.studentTitle ?? null,
  student_description: a.studentDescription ?? null,
  is_daily: a.isDaily ?? false,
  created_at: a.createdAt,
  reward_cents: a.rewardCents ?? null,
  reward: a.reward ?? null,
  article: a.article ?? null,
  sentence_builder: a.sentenceBuilder ?? null,
  link_choice: a.linkChoice ?? null,
  tags: a.tags ?? [],
});

const rowToTemplate = (r: Row): PlanTemplate => ({
  id: r.id,
  name: r.name,
  subject: r.subject,
  activities: r.activities ?? [],
  createdAt: r.created_at,
});

const rowToWeeklyScheduleEntry = (r: Row): WeeklyScheduleEntry => ({
  id: r.id,
  studentId: r.student_id,
  subject: r.subject,
  day: r.day,
  templateId: r.template_id,
});

const weeklyScheduleEntryToRow = (w: WeeklyScheduleEntry): Row => ({
  id: w.id,
  student_id: w.studentId,
  subject: w.subject,
  day: w.day,
  template_id: w.templateId,
});

const rowToAssignment = (r: Row): Assignment => ({
  id: r.id,
  studentId: r.student_id,
  subject: r.subject,
  templateId: r.template_id,
  startDate: r.start_date,
  endDate: r.end_date,
  mode: r.mode,
  applied: r.applied ?? false,
  deletedAt: r.deleted_at ?? null,
});

const assignmentToRow = (a: Assignment): Row => ({
  id: a.id,
  student_id: a.studentId,
  subject: a.subject,
  template_id: a.templateId,
  start_date: a.startDate,
  end_date: a.endDate,
  mode: a.mode,
  applied: a.applied,
  deleted_at: a.deletedAt ?? null,
});

const rowToLiteracyFocusSet = (r: Row): LiteracyFocusSet => ({
  id: r.id,
  studentId: r.student_id,
  startDate: r.start_date,
  endDate: r.end_date,
  phonicsPatterns: r.phonics_patterns ?? [],
  morphemes: r.morphemes ?? [],
  practiceWords: r.practice_words ?? [],
});

const literacyFocusSetToRow = (f: LiteracyFocusSet): Row => ({
  id: f.id,
  student_id: f.studentId,
  start_date: f.startDate,
  end_date: f.endDate,
  phonics_patterns: f.phonicsPatterns,
  morphemes: f.morphemes,
  practice_words: f.practiceWords,
});

// ---------------------------------------------------------------------------
// Fetch everything once, folded into the shapes the store keeps in memory
// ---------------------------------------------------------------------------

export interface BadgeCounters {
  subjectsCompletedCount: Partial<Record<Subject, number>>;
  finalChecksPassed: Partial<Record<Subject, number>>;
}
const emptyBadgeCounters = (): BadgeCounters => ({ subjectsCompletedCount: {}, finalChecksPassed: {} });

export interface HydratedState {
  students: Student[];
  rotations: Record<string, Record<Subject, Task[]>>;
  progress: ProgressMap;
  helpPings: HelpPing[];
  studentFeedback: StudentFeedback[];
  quizStruggles: QuizStruggle[];
  selCheckIns: SelCheckIn[];
  chessGames: ChessGameRecord[];
  styleLooks: StyleLookRow[];
  offscreenReviews: OffscreenReview[];
  quizAttempts: QuizAttemptRecord[];
  badges: BadgeDef[];
  badgeEarns: BadgeEarn[];
  breakPool: BreakPoolItem[];
  questionSets: QuestionSet[];
  activityLibrary: ActivityLibraryItem[];
  planTemplates: PlanTemplate[];
  weeklySchedule: WeeklyScheduleEntry[];
  assignments: Assignment[];
  literacyFocusSets: LiteracyFocusSet[];
  transactions: Transaction[];
  articleAnnotations: Record<string, ArticleAnnotationSet>;
  sentenceBuilderResponses: Record<string, SentenceBuilderResponse>;
  chatMessages: ChatMessage[];
  notes: Note[];
  savedWhiteboards: SavedWhiteboard[];
  marketplaceItems: MarketplaceItem[];
  worldObjects: WorldObject[];
  wallSegments: WallSegment[];
  groundPatches: GroundPatch[];
  groundBounds: GroundBounds;
  pets: StudentPet[];
  homeRooms: HomeRoomDef[];
  cinemaVideos: CinemaVideo[];
  scratchGames: ScratchGame[];
  musicTracks: MusicTrack[];
  farmerMarketOffers: FarmerMarketOffer[];
  focuses: Focus[];
  assignmentCompletionReward: AssignmentCompletionReward | null;
  emotePriceOverrides: Record<string, number>;
  npcTitleOverrides: Record<string, string>;
  npcVoiceOverrides: Record<string, string>;
  layoutOverrides: Record<string, LayoutOverride>;
  groundTexture: string | null;
  skyColor: string | null;
  skyTexture: string | null;
  avatarPriceOverrides: Record<string, number>;
  rotationModes: Record<string, Record<Subject, RotationMode>>;
  taskCompletionCounts: Record<string, number>;
  toolUsage: Record<string, ToolKey[]>;
  correctionsCount: Record<string, number>;
  scratchText: Record<string, string>;
  onboardedIds: string[];
  weeklyPlanApplied: Record<string, Partial<Record<Subject, string>>>;
  badgeCounters: Record<string, BadgeCounters>;
}

export async function fetchAll(): Promise<HydratedState> {
  const [
    studentsRes, rotationsRes, progressRes, pingsRes, reviewsRes,
    badgesRes, earnsRes, poolRes, setsRes, modesRes, metaRes, activitiesRes, templatesRes, scheduleRes, assignmentsRes,
    quizAttemptsRes, transactionsRes, annotationsRes, sbResponsesRes, chatMessagesRes, notesRes, marketplaceItemsRes, appSettingsRes,
    literacyFocusSetsRes, worldObjectsRes, focusesRes, wallSegmentsRes, studentFeedbackRes, quizStrugglesRes, groundPatchesRes, studentPetsRes, homeRoomsRes, cinemaVideosRes, scratchGamesRes, musicTracksRes, farmerMarketOffersRes, savedWhiteboardsRes, selCheckInsRes, chessGamesRes, styleLooksRes,
  ] = await Promise.all([
    supabase.from('students').select('*'),
    supabase.from('rotations').select('*'),
    supabase.from('subject_progress').select('*'),
    supabase.from('help_pings').select('*'),
    supabase.from('offscreen_reviews').select('*'),
    supabase.from('badges').select('*'),
    supabase.from('badge_earns').select('*'),
    supabase.from('break_pool_items').select('*'),
    supabase.from('question_sets').select('*'),
    supabase.from('rotation_modes').select('*'),
    supabase.from('student_meta').select('*'),
    supabase.from('activity_library').select('*'),
    supabase.from('plan_templates').select('*'),
    supabase.from('weekly_schedule').select('*'),
    supabase.from('assignments').select('*'),
    supabase.from('quiz_attempts').select('*'),
    supabase.from('transactions').select('*'),
    supabase.from('article_annotations').select('*'),
    supabase.from('sentence_builder_responses').select('*'),
    supabase.from('chat_messages').select('*'),
    supabase.from('notes').select('*'),
    supabase.from('marketplace_items').select('*'),
    supabase.from('app_settings').select('*').eq('id', 'global').maybeSingle(),
    supabase.from('literacy_focus_sets').select('*'),
    supabase.from('world_objects').select('*'),
    supabase.from('focuses').select('*'),
    supabase.from('wall_segments').select('*'),
    supabase.from('student_feedback').select('*'),
    supabase.from('quiz_struggles').select('*'),
    supabase.from('ground_patches').select('*'),
    supabase.from('student_pets').select('*'),
    supabase.from('home_rooms').select('*'),
    supabase.from('cinema_videos').select('*'),
    supabase.from('scratch_games').select('*'),
    supabase.from('music_tracks').select('*'),
    supabase.from('farmer_market_offers').select('*'),
    supabase.from('saved_whiteboards').select('*'),
    supabase.from('sel_check_ins').select('*'),
    // Not in the must-succeed list below: until the chess_games migration
    // has been run, the rest of the app still loads normally.
    supabase.from('chess_games').select('*'),
    supabase.from('style_looks').select('*'),
  ]);

  for (const res of [studentsRes, rotationsRes, progressRes, pingsRes, reviewsRes, badgesRes, earnsRes, poolRes, setsRes, modesRes, metaRes, activitiesRes, templatesRes, scheduleRes, assignmentsRes, quizAttemptsRes, transactionsRes, annotationsRes, sbResponsesRes, chatMessagesRes, notesRes, marketplaceItemsRes, appSettingsRes, literacyFocusSetsRes, worldObjectsRes, focusesRes, wallSegmentsRes, studentFeedbackRes, quizStrugglesRes, groundPatchesRes, studentPetsRes, homeRoomsRes, cinemaVideosRes, scratchGamesRes, musicTracksRes, selCheckInsRes]) {
    if (res.error) throw res.error;
  }

  const rotations: Record<string, Record<Subject, Task[]>> = {};
  for (const r of rotationsRes.data ?? []) {
    (rotations[r.student_id] ??= {} as Record<Subject, Task[]>)[r.subject as Subject] = r.tasks ?? [];
  }

  const progress: ProgressMap = {};
  for (const r of progressRes.data ?? []) {
    (progress[r.student_id] ??= {} as ProgressMap[string])[r.subject as Subject] = rowToProgress(r);
  }

  const rotationModes: Record<string, Record<Subject, RotationMode>> = {};
  for (const r of modesRes.data ?? []) {
    (rotationModes[r.student_id] ??= {} as Record<Subject, RotationMode>)[r.subject as Subject] = r.mode;
  }

  const taskCompletionCounts: Record<string, number> = {};
  const toolUsage: Record<string, ToolKey[]> = {};
  const correctionsCount: Record<string, number> = {};
  const scratchText: Record<string, string> = {};
  const onboardedIds: string[] = [];
  const weeklyPlanApplied: Record<string, Partial<Record<Subject, string>>> = {};
  const badgeCounters: Record<string, BadgeCounters> = {};
  for (const r of metaRes.data ?? []) {
    for (const [taskId, count] of Object.entries(r.task_completion_counts ?? {})) {
      taskCompletionCounts[`${r.student_id}:${taskId}`] = count as number;
    }
    toolUsage[r.student_id] = r.tool_usage ?? [];
    correctionsCount[r.student_id] = r.corrections_count ?? 0;
    scratchText[r.student_id] = r.scratch_text ?? '';
    if (r.onboarded) onboardedIds.push(r.student_id);
    weeklyPlanApplied[r.student_id] = r.weekly_plan_applied ?? {};
    badgeCounters[r.student_id] = r.badge_counters ?? emptyBadgeCounters();
  }

  return {
    students: (studentsRes.data ?? []).map(rowToStudent),
    rotations,
    progress,
    helpPings: (pingsRes.data ?? []).map(rowToHelpPing),
    studentFeedback: (studentFeedbackRes.data ?? []).map(rowToStudentFeedback),
    quizStruggles: (quizStrugglesRes.data ?? []).map(rowToQuizStruggle),
    selCheckIns: (selCheckInsRes.data ?? []).map(rowToSelCheckIn),
    chessGames: (chessGamesRes.data ?? []).map(rowToChessGame),
    styleLooks: (styleLooksRes.data ?? []).map(rowToStyleLook),
    offscreenReviews: (reviewsRes.data ?? []).map(rowToOffscreenReview),
    quizAttempts: (quizAttemptsRes.data ?? []).map(rowToQuizAttempt),
    badges: (badgesRes.data ?? []).map(rowToBadge),
    badgeEarns: (earnsRes.data ?? []).map(rowToBadgeEarn),
    breakPool: (poolRes.data ?? []).map(rowToBreakPoolItem),
    questionSets: (setsRes.data ?? []).map(rowToQuestionSet),
    activityLibrary: (activitiesRes.data ?? []).map(rowToActivity),
    planTemplates: (templatesRes.data ?? []).map(rowToTemplate),
    weeklySchedule: (scheduleRes.data ?? []).map(rowToWeeklyScheduleEntry),
    assignments: (assignmentsRes.data ?? []).map(rowToAssignment),
    literacyFocusSets: (literacyFocusSetsRes.data ?? []).map(rowToLiteracyFocusSet),
    transactions: (transactionsRes.data ?? []).map(rowToTransaction),
    articleAnnotations: Object.fromEntries(
      (annotationsRes.data ?? []).map(rowToAnnotation).map((a) => [annotationKey(a.studentId, a.taskId, a.articleIndex), a]),
    ),
    sentenceBuilderResponses: Object.fromEntries(
      (sbResponsesRes.data ?? []).map(rowToSbResponse).map((a) => [sbResponseKey(a.studentId, a.taskId), a]),
    ),
    chatMessages: (chatMessagesRes.data ?? []).map(rowToChatMessage),
    notes: (notesRes.data ?? []).map(rowToNote),
    savedWhiteboards: (savedWhiteboardsRes.data ?? []).map(rowToSavedWhiteboard),
    marketplaceItems: (marketplaceItemsRes.data ?? []).map(rowToMarketplaceItem),
    worldObjects: (worldObjectsRes.data ?? []).map(rowToWorldObject),
    wallSegments: (wallSegmentsRes.data ?? []).map(rowToWallSegment),
    groundPatches: (groundPatchesRes.data ?? []).map(rowToGroundPatch),
    pets: (studentPetsRes.data ?? []).map(rowToStudentPet),
    homeRooms: (homeRoomsRes.data ?? []).map(rowToHomeRoom),
    cinemaVideos: (cinemaVideosRes.data ?? []).map(rowToCinemaVideo),
    scratchGames: (scratchGamesRes.data ?? []).map(rowToScratchGame),
    musicTracks: (musicTracksRes.data ?? []).map(rowToMusicTrack),
    farmerMarketOffers: (farmerMarketOffersRes.data ?? []).map(rowToFarmerMarketOffer),
    focuses: (focusesRes.data ?? []).map(rowToFocus),
    assignmentCompletionReward: appSettingsRes.data ? rowToAppSettings(appSettingsRes.data) : DEFAULT_ASSIGNMENT_COMPLETION_REWARD,
    emotePriceOverrides: appSettingsRes.data?.emote_price_overrides ?? {},
    avatarPriceOverrides: appSettingsRes.data?.avatar_price_overrides ?? {},
    npcTitleOverrides: appSettingsRes.data?.npc_title_overrides ?? {},
    npcVoiceOverrides: appSettingsRes.data?.npc_voice_overrides ?? {},
    layoutOverrides: appSettingsRes.data?.layout_overrides ?? {},
    groundTexture: appSettingsRes.data?.ground_texture ?? null,
    skyColor: appSettingsRes.data?.sky_color ?? null,
    skyTexture: appSettingsRes.data?.sky_texture ?? null,
    groundBounds: sanitizeGroundBounds(appSettingsRes.data?.ground_bounds),
    rotationModes,
    taskCompletionCounts,
    toolUsage,
    correctionsCount,
    scratchText,
    onboardedIds,
    weeklyPlanApplied,
    badgeCounters,
  };
}

// ---------------------------------------------------------------------------
// Push (write-through) helpers — best-effort, fire-and-forget from the
// store's point of view; errors are logged so a broken sync is visible in
// the console rather than silently dropped.
// ---------------------------------------------------------------------------

// A single flaky request (a dropped wifi packet, a tab backgrounded mid-
// request, a brief Supabase hiccup) used to mean that write was just gone
// — nothing retried it, and the only trace was a console.error nobody was
// looking at. That's how something like a daily-spin prize could vanish
// on the very write that was supposed to save it, with no visible error
// to the student or teacher. Retry a few times with backoff before
// finally giving up and logging, so a one-off network blip doesn't cost
// real data.
const RETRY_DELAYS_MS = [500, 1500, 4000, 8000];

// Set by the store once it's created (sync.ts can't import the store —
// the store imports this file) so a save that fails even after every
// retry can surface something the teacher/student actually sees, instead
// of only a console.error nobody's watching. A repeated, identical
// failure here (e.g. every save to one table) usually means a schema
// mismatch — a column the app expects that a migration hasn't been run
// for yet — not a network blip, so surfacing it matters even more than
// for a one-off.
let onPersistentSyncFailure: ((label: string, message: string) => void) | null = null;
export function setSyncFailureHandler(fn: (label: string, message: string) => void) {
  onPersistentSyncFailure = fn;
}

// Writes that ran out of retries land here instead of just vanishing, so a
// classroom wifi drop that outlasts the retry window doesn't permanently
// lose the change (a coin balance, a saved answer) the moment the alert is
// dismissed. They're replayed automatically the instant the browser reports
// it's back online, on a slow background sweep as a fallback for devices
// that don't fire that event reliably, and on demand via retryPendingSync
// (wired to the "Retry now" button on the sync-trouble alert).
type PendingWrite = { run: () => PromiseLike<{ error: { message: string } | null }>; label: string };
let pendingWrites: PendingWrite[] = [];

// A schema mismatch (a column the app's code expects that the real
// database doesn't have yet — the exact failure a pending, not-yet-run
// `supabase/schema.sql` migration produces) is never going to succeed no
// matter how many times it's retried. Direct teacher report: a student
// kept seeing the sync-trouble banner reappear every 20 seconds because
// this class of error used to be queued and retried forever, identically
// to a real transient network failure — indistinguishable to a student
// staring at a red banner that never resolves. Detected by PostgREST's
// own error shape for this (code PGRST204) or the message text Supabase
// uses for it, so it's reported once and then left alone instead of
// silently hammering the database with the same doomed request forever.
function isPermanentSchemaError(error: { code?: string; message: string }): boolean {
  return error.code === 'PGRST204' || /could not find the .* column/i.test(error.message);
}

// At most a few saves travel at once (teacher report 2026-10-11, a blank Build Mode after building
// the new town: hundreds of saves sent at the same moment ran the browser out of connections,
// "net::ERR_INSUFFICIENT_RESOURCES", so saves failed and even the 3D models stopped loading).
// The rest wait their turn in order.
const MAX_IN_FLIGHT = 6;
let inFlight = 0;
const waiting: (() => void)[] = [];
let backlog = 0;
async function limited<T>(run: () => PromiseLike<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) await new Promise<void>((resolve) => waiting.push(resolve));
  inFlight++;
  try { return await run(); }
  catch (e) { return { error: { message: String(e) } } as unknown as T; }
  finally { inFlight--; waiting.shift()?.(); }
}
// How many saves are still on their way (or waiting to retry); 0 when everything is saved.
export const syncBacklog = () => backlog + pendingWrites.length;
if (typeof window !== 'undefined') {
  // Leaving with saves still on their way would lose them, so the browser asks first.
  window.addEventListener('beforeunload', (e) => { if (syncBacklog() > 0) { e.preventDefault(); e.returnValue = ''; } });
}

async function pushWithRetry(run: () => PromiseLike<{ error: { code?: string; message: string } | null }>, label: string) {
  backlog++;
  try { await pushWithRetryInner(run, label); } finally { backlog--; }
}
async function pushWithRetryInner(run: () => PromiseLike<{ error: { code?: string; message: string } | null }>, label: string) {
  for (let attempt = 0; ; attempt++) {
    const res = await limited(run);
    if (!res.error) return;
    if (isPermanentSchemaError(res.error)) {
      console.error(`[sync] ${label} hit a permanent schema mismatch, not retrying:`, res.error.message);
      onPersistentSyncFailure?.(label, res.error.message);
      return;
    }
    if (attempt >= RETRY_DELAYS_MS.length) {
      console.error(`[sync] ${label} failed after ${attempt + 1} attempts:`, res.error.message);
      pendingWrites.push({ run, label });
      onPersistentSyncFailure?.(label, res.error.message);
      return;
    }
    console.warn(`[sync] ${label} failed (attempt ${attempt + 1}), retrying:`, res.error.message);
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
  }
}

export function retryPendingSync() {
  if (pendingWrites.length === 0) return;
  const queued = pendingWrites;
  pendingWrites = [];
  for (const w of queued) void pushWithRetry(w.run, w.label);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', retryPendingSync);
  setInterval(() => {
    if (pendingWrites.length > 0) retryPendingSync();
  }, 20000);
}

const upsert = (table: string, row: Row) => {
  if (!isSupabaseConfigured) return;
  void pushWithRetry(() => supabase.from(table).upsert(row), `upsert ${table}`);
};

// Build Queue 276: columns added by RUN_THIS_IN_SQL_EDITOR.sql. She ran it (2026-10-20), so they are sent again;
// if a database is still missing one, the save goes through without it instead of failing.
const upsertOptional = (table: string, row: Row, optional: string[]) => {
  if (!isSupabaseConfigured) return;
  void pushWithRetry(async () => {
    const res = await supabase.from(table).upsert(row);
    if (res.error && optional.some((c) => res.error!.message?.includes(c))) {
      const slim = { ...row }; optional.forEach((c) => delete slim[c]);
      return supabase.from(table).upsert(slim);
    }
    return res;
  }, `upsert ${table}`);
};

const remove = (table: string, match: Row) => {
  if (!isSupabaseConfigured) return;
  void pushWithRetry(() => supabase.from(table).delete().match(match), `delete ${table}`);
};

export const pushStudent = (s: Student) => upsert('students', studentToRow(s));
export const deleteStudentRemote = (id: string) => remove('students', { id });

// camelCase Student field -> snake_case students column, for pushStudentPatch below.
const STUDENT_COLUMNS: Record<keyof Student, string> = {
  id: 'id',
  name: 'name',
  avatar: 'avatar',
  streak: 'streak',
  lastCompletedDate: 'last_completed_date',
  streakHidden: 'streak_hidden',
  badgeIds: 'badge_ids',
  featureToggles: 'feature_toggles',
  ttsSettings: 'tts_settings',
  createdAt: 'created_at',
  customTools: 'custom_tools',
  coins: 'coins',
  savingsGoalLabel: 'savings_goal_label',
  savingsGoalCents: 'savings_goal_cents',
  countItOutEnabled: 'count_it_out_enabled',
  ownedAvatarIds: 'owned_avatar_ids',
  ownedEmoteIds: 'owned_emote_ids',
  equippedEmoteId: 'equipped_emote_id',
  skipTokens: 'skip_tokens',
  lastSpinDate: 'last_spin_date',
  ownedFontIds: 'owned_font_ids',
  equippedFontId: 'equipped_font_id',
  ownedColorIds: 'owned_color_ids',
  equippedColorId: 'equipped_color_id',
  equippedHighlightColorId: 'equipped_highlight_color_id',
  equippedMarkerColorId: 'equipped_marker_color_id',
  ownedVoiceIds: 'owned_voice_ids',
  equippedVoiceId: 'equipped_voice_id',
  ownedPrizeIds: 'owned_prize_ids',
  ownedHomeItemIds: 'owned_home_item_ids',
  quizTheme: 'quiz_theme',
  bonusSpinAvailable: 'bonus_spin_available',
  worldQuest1MetIds: 'world_quest1_met_ids',
  favoriteCinemaVideoIds: 'favorite_cinema_video_ids',
  favoriteScratchGameIds: 'favorite_scratch_game_ids',
  lastMysteryPackOpenedDate: 'last_mystery_pack_opened_date',
  worldMoveSensitivity: 'world_move_sensitivity',
  worldNpcLastTalkDates: 'world_npc_last_talk_dates',
  worldJokesHeardIds: 'world_jokes_heard_ids',
  worldTalkRewardCents: 'world_talk_reward_cents',
  worldDpadSide: 'world_dpad_side',
  worldShowArrivalCard: 'world_show_arrival_card',
  worldShowDeskGlow: 'world_show_desk_glow',
  islandBuildUnlocked: 'island_build_unlocked',
  lastSeenChangelogId: 'last_seen_changelog_id',
  worldReduceMotion: 'world_reduce_motion',
  vehicleSoundEnabled: 'vehicle_sound_enabled',
  dyslexiaFont: 'dyslexia_font',
  homeWallColor: 'home_wall_color',
  homeFloorTexture: 'home_floor_texture',
  houseExteriorPath: 'house_exterior_path',
  petCouponRedeemed: 'pet_coupon_redeemed',
  discoveredPetDefIds: 'discovered_pet_def_ids',
  shelterDonationsCents: 'shelter_donations_cents',
  showSentenceBuildingHints: 'show_sentence_building_hints',
  showPunctuationTiles: 'show_punctuation_tiles',
  bakeryQuestionsAnswered: 'bakery_questions_answered',
  bakeryLeaderboard: 'bakery_leaderboard',
  bakeryMilestoneTier: 'bakery_milestone_tier',
  bakeryMilestoneCount: 'bakery_milestone_count',
  castleDefenseQuestionsAnswered: 'castle_defense_questions_answered',
  castleDefenseMilestoneTier: 'castle_defense_milestone_tier',
  castleDefenseMilestoneCount: 'castle_defense_milestone_count',
  unlockedCharacterIds: 'unlocked_character_ids',
  equippedCharacterId: 'equipped_character_id',
  selZoneTools: 'sel_zone_tools',
};

// Writes only the changed columns (a real SQL UPDATE), instead of
// pushStudent's full-row upsert of whatever the client last had in memory.
// Two updateStudent() calls for the same student (e.g. a daily-spin prize
// grant and an unrelated streak/bonus-spin update landing moments apart)
// used to each push their own full snapshot of every column; whichever
// network request reached Supabase last won outright and silently reverted
// every column the other one had just changed — that's how a spin prize (or
// the "already spun today" flag itself) could vanish after a refresh.
// Patching only the touched columns means two concurrent writes to
// different fields can never clobber each other, regardless of arrival order.
export const pushStudentPatch = (id: string, patch: Partial<Student>) => {
  if (!isSupabaseConfigured) return;
  const row: Row = {};
  for (const key of Object.keys(patch) as (keyof Student)[]) {
    const col = STUDENT_COLUMNS[key];
    if (col) row[col] = patch[key];
  }
  if (Object.keys(row).length === 0) return;
  void pushWithRetry(() => supabase.from('students').update(row).eq('id', id), 'update students');
};

export const pushRotation = (studentId: string, subject: Subject, tasks: Task[]) =>
  upsert('rotations', { student_id: studentId, subject, tasks });

export const pushProgress = (studentId: string, subject: Subject, p: SubjectProgress) =>
  upsert('subject_progress', progressToRow(studentId, subject, p));

export const pushHelpPing = (h: HelpPing) =>
  upsert('help_pings', { id: h.id, student_id: h.studentId, occurred_at: h.timestamp, resolved: h.resolved });

export const pushStudentFeedback = (f: StudentFeedback) => upsert('student_feedback', studentFeedbackToRow(f));

export const pushQuizStruggle = (q: QuizStruggle) => upsert('quiz_struggles', quizStruggleToRow(q));

export const pushSelCheckIn = (c: SelCheckIn) => upsert('sel_check_ins', selCheckInToRow(c));
export const pushChessGame = (g: ChessGameRecord) => upsert('chess_games', chessGameToRow(g));
// Writes for the same row go out one after another (Build Queue 227): a quick rename followed by Save changes used
// to send two writes at once, and if the older one landed last it wiped the title and facts.
const styleChains = new Map<string, Promise<unknown>>();
// Build Queue 910: one row read fresh from the database (style_looks has no live updates), so a student's open
// dashboard sees Initiate Quest within half a minute.
export async function fetchStyleLook(ownerId: string): Promise<StyleLookRow | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('style_looks').select('*').eq('owner_id', ownerId).maybeSingle();
  return error || !data ? null : rowToStyleLook(data as Row);
}
export const pushStyleLook = (ownerId: string, look: unknown) => {
  if (!isSupabaseConfigured) return;
  const row = { owner_id: ownerId, look, updated_at: new Date().toISOString() };
  const next = (styleChains.get(ownerId) ?? Promise.resolve())
    .then(() => pushWithRetry(() => supabase.from('style_looks').upsert(row), 'upsert style_looks'))
    .catch(() => undefined);
  styleChains.set(ownerId, next);
};

export const pushOffscreenReview = (o: OffscreenReview) =>
  upsert('offscreen_reviews', {
    id: o.id,
    student_id: o.studentId,
    subject: o.subject,
    task_id: o.taskId,
    task_title: o.taskTitle,
    occurred_at: o.timestamp,
    verified: o.verified,
    photo_url: o.photoUrl ?? null,
  });

export const pushQuizAttempt = (a: QuizAttemptRecord) => upsert('quiz_attempts', quizAttemptToRow(a));

export const pushBadge = (b: BadgeDef) => upsert('badges', badgeToRow(b));
export const deleteBadgeRemote = (id: string) => remove('badges', { id });

export const pushBadgeEarn = (e: BadgeEarn) =>
  upsert('badge_earns', { id: e.id, student_id: e.studentId, badge_id: e.badgeId, earned_at: e.date });
export const deleteBadgeEarnRemote = (id: string) => remove('badge_earns', { id });

export const pushTransaction = (t: Transaction) => upsert('transactions', transactionToRow(t));
export const deleteTransactionRemote = (id: string) => remove('transactions', { id });

export const pushWorldObject = (o: WorldObject) => upsert('world_objects', worldObjectToRow(o));
export const deleteWorldObjectRemote = (id: string) => remove('world_objects', { id });

export const pushWallSegment = (w: WallSegment) => upsert('wall_segments', wallSegmentToRow(w));
export const deleteWallSegmentRemote = (id: string) => remove('wall_segments', { id });
export const pushGroundPatch = (p: GroundPatch) => upsert('ground_patches', groundPatchToRow(p));
export const deleteGroundPatchRemote = (id: string) => remove('ground_patches', { id });
export const pushStudentPet = (p: StudentPet) => upsert('student_pets', studentPetToRow(p));
export const deleteStudentPetRemote = (id: string) => remove('student_pets', { id });
export const pushHomeRoom = (rm: HomeRoomDef) => upsert('home_rooms', homeRoomToRow(rm));
export const deleteHomeRoomRemote = (id: string) => remove('home_rooms', { id });

export const pushFocus = (f: Focus) => upsert('focuses', focusToRow(f));
export const deleteFocusRemote = (id: string) => remove('focuses', { id });
export const pushAnnotation = (a: ArticleAnnotationSet) => upsert('article_annotations', annotationToRow(a));
export const pushSbResponse = (a: SentenceBuilderResponse) => upsert('sentence_builder_responses', sbResponseToRow(a));
export const pushChatMessage = (m: ChatMessage) => upsert('chat_messages', chatMessageToRow(m));
export const pushNote = (n: Note) => upsert('notes', noteToRow(n));
export const deleteNoteRemote = (id: string) => remove('notes', { id });
export const pushSavedWhiteboard = (w: SavedWhiteboard) => upsert('saved_whiteboards', savedWhiteboardToRow(w));
export const deleteSavedWhiteboardRemote = (id: string) => remove('saved_whiteboards', { id });
export const pushMarketplaceItem = (it: MarketplaceItem) => upsertOptional('marketplace_items', marketplaceItemToRow(it), ['model_path']);
export const deleteMarketplaceItemRemote = (id: string) => remove('marketplace_items', { id });

export const pushAppSettings = (reward: AssignmentCompletionReward | null) =>
  upsert('app_settings', { id: 'global', assignment_completion_reward: reward, updated_at: new Date().toISOString() });

export const pushEmotePriceOverrides = (overrides: Record<string, number>) =>
  upsert('app_settings', { id: 'global', emote_price_overrides: overrides, updated_at: new Date().toISOString() });

export const pushNpcTitleOverrides = (overrides: Record<string, string>) =>
  upsert('app_settings', { id: 'global', npc_title_overrides: overrides, updated_at: new Date().toISOString() });

export const pushNpcVoiceOverrides = (overrides: Record<string, string>) =>
  upsert('app_settings', { id: 'global', npc_voice_overrides: overrides, updated_at: new Date().toISOString() });

export const pushLayoutOverrides = (overrides: Record<string, LayoutOverride>) =>
  upsert('app_settings', { id: 'global', layout_overrides: overrides, updated_at: new Date().toISOString() });

export const pushGroundTexture = (path: string | null) =>
  upsert('app_settings', { id: 'global', ground_texture: path, updated_at: new Date().toISOString() });

export const pushSkyColor = (color: string | null) =>
  upsert('app_settings', { id: 'global', sky_color: color, updated_at: new Date().toISOString() });

export const pushSkyTexture = (path: string | null) =>
  upsert('app_settings', { id: 'global', sky_texture: path, updated_at: new Date().toISOString() });

export const pushGroundBounds = (bounds: GroundBounds) =>
  upsert('app_settings', { id: 'global', ground_bounds: bounds, updated_at: new Date().toISOString() });

export const pushAvatarPriceOverrides = (overrides: Record<string, number>) =>
  upsert('app_settings', { id: 'global', avatar_price_overrides: overrides, updated_at: new Date().toISOString() });

export const pushBreakPoolItem = (i: BreakPoolItem) =>
  upsert('break_pool_items', { id: i.id, title: i.title, kind: i.kind, value: i.value, student_id: i.studentId ?? null });
export const deleteBreakPoolItemRemote = (id: string) => remove('break_pool_items', { id });

// description/is_focus/focused_at were dropped from this upsert for a while
// as a stopgap (see git history) after a production outage caused by the
// matching schema.sql migration never having been run — teacher confirmed
// that migration run 2026-10-01, so all three fields are back in the save
// payload below; starring a set / writing a description now actually
// persists to the database.
export const pushQuestionSet = (q: QuestionSet) =>
  upsert('question_sets', {
    id: q.id,
    name: q.name,
    subject: q.subject,
    kind: q.kind,
    questions: q.questions,
    cards: q.cards,
    created_at: q.createdAt,
    tags: q.tags ?? [],
    description: q.description ?? null,
    is_focus: q.isFocus ?? false,
    focused_at: q.focusedAt ?? null,
  });
export const deleteQuestionSetRemote = (id: string) => remove('question_sets', { id });

export const pushCinemaVideo = (v: CinemaVideo) =>
  upsert('cinema_videos', {
    id: v.id,
    title: v.title,
    source: v.source,
    url: v.url,
    cover_image_url: v.coverImageUrl ?? null,
    created_at: v.createdAt,
    tags: v.tags ?? [],
    duration_seconds: v.durationSeconds ?? null,
  });
export const deleteCinemaVideoRemote = (id: string) => remove('cinema_videos', { id });

export const pushScratchGame = (g: ScratchGame) =>
  upsert('scratch_games', {
    id: g.id,
    title: g.title,
    project_id: g.projectId,
    created_at: g.createdAt,
    tags: g.tags ?? [],
  });
export const deleteScratchGameRemote = (id: string) => remove('scratch_games', { id });

export const pushMusicTrack = (m: MusicTrack) =>
  upsert('music_tracks', {
    id: m.id,
    title: m.title,
    url: m.url,
    created_at: m.createdAt,
    tags: m.tags ?? [],
  });
export const deleteMusicTrackRemote = (id: string) => remove('music_tracks', { id });

export const pushFarmerMarketOffer = (o: FarmerMarketOffer) =>
  upsert('farmer_market_offers', {
    id: o.id,
    student_id: o.studentId,
    kind: o.kind,
    offered_item_id: o.offeredItemId,
    wants_item_id: o.wantsItemId ?? null,
    wants_pet_rarity: o.wantsPetRarity ?? null,
    status: o.status,
    accepted_by_student_id: o.acceptedByStudentId ?? null,
    accepted_with_pet_id: o.acceptedWithPetId ?? null,
    created_at: o.createdAt,
    responded_at: o.respondedAt ?? null,
  });
export const deleteFarmerMarketOfferRemote = (id: string) => remove('farmer_market_offers', { id });

// Claudia's review (HIGH #1): a plain upsert here would let two students
// who both tap Accept on the same still-open offer within the realtime-
// sync latency window each pass local validation and locally trade away
// an item, with only one of the two upserts "winning" remotely — the
// loser's item silently changes with no explanation, a bad failure mode
// for this population. This is a real conditional write instead: only an
// UPDATE that still finds status = 'open' actually applies, so exactly
// one of two simultaneous accepts can ever succeed. Returns whether THIS
// call won the race — the caller must not touch local student ownership
// unless this returns true.
export async function acceptFarmerMarketOfferRemote(id: string, acceptedByStudentId: string, acceptedWithPetId?: string): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  const { data, error } = await supabase
    .from('farmer_market_offers')
    .update({ status: 'accepted', accepted_by_student_id: acceptedByStudentId, accepted_with_pet_id: acceptedWithPetId ?? null, responded_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'open')
    .select();
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export const pushRotationMode = (studentId: string, subject: Subject, mode: RotationMode) =>
  upsert('rotation_modes', { student_id: studentId, subject, mode });

export const pushActivity = (a: ActivityLibraryItem) => upsertOptional('activity_library', activityToRow(a), ['student_title', 'student_description']);
export const deleteActivityRemote = (id: string) => remove('activity_library', { id });

export const pushTemplate = (t: PlanTemplate) =>
  upsert('plan_templates', { id: t.id, name: t.name, subject: t.subject, activities: t.activities, created_at: t.createdAt });
export const deleteTemplateRemote = (id: string) => remove('plan_templates', { id });

export const pushWeeklyScheduleEntry = (w: WeeklyScheduleEntry) => upsert('weekly_schedule', weeklyScheduleEntryToRow(w));
export const deleteWeeklyScheduleEntryRemote = (id: string) => remove('weekly_schedule', { id });

export const pushAssignment = (a: Assignment) => upsert('assignments', assignmentToRow(a));
export const deleteAssignmentRemote = (id: string) => remove('assignments', { id });

export const pushLiteracyFocusSet = (f: LiteracyFocusSet) => upsert('literacy_focus_sets', literacyFocusSetToRow(f));
export const deleteLiteracyFocusSetRemote = (id: string) => remove('literacy_focus_sets', { id });

export interface StudentMetaSlice {
  taskCompletionCounts: Record<string, number>; // just this student's, keyed by taskId (not the composite key)
  toolUsage: ToolKey[];
  correctionsCount: number;
  scratchText: string;
  onboarded: boolean;
  weeklyPlanApplied: Partial<Record<Subject, string>>; // subject -> last ISO date its weekly schedule was auto-applied
  badgeCounters: BadgeCounters;
}

export const pushStudentMeta = (studentId: string, data: StudentMetaSlice) =>
  upsert('student_meta', {
    student_id: studentId,
    task_completion_counts: data.taskCompletionCounts,
    tool_usage: data.toolUsage,
    corrections_count: data.correctionsCount,
    scratch_text: data.scratchText,
    onboarded: data.onboarded,
    weekly_plan_applied: data.weeklyPlanApplied,
    badge_counters: data.badgeCounters,
  });

// ---------------------------------------------------------------------------
// Realtime: fold incoming changes into existing in-memory collections
// ---------------------------------------------------------------------------

export type ChangeEvent = 'INSERT' | 'UPDATE' | 'DELETE';

export function applyArrayRow<T extends { id: string }>(
  arr: T[],
  eventType: ChangeEvent,
  mapRow: (r: Row) => T,
  newRow: Row | null,
  oldRow: Row | null,
): T[] {
  if (eventType === 'DELETE') {
    const id = oldRow?.id;
    return id ? arr.filter((x) => x.id !== id) : arr;
  }
  if (!newRow) return arr;
  const mapped = mapRow(newRow);
  const idx = arr.findIndex((x) => x.id === mapped.id);
  if (idx === -1) return [mapped, ...arr];
  const next = [...arr];
  next[idx] = mapped;
  return next;
}

export function applyNestedRow<T>(
  map: Record<string, Record<Subject, T>>,
  eventType: ChangeEvent,
  mapRow: (r: Row) => T,
  newRow: Row | null,
  oldRow: Row | null,
): Record<string, Record<Subject, T>> {
  const studentId: string | undefined = newRow?.student_id ?? oldRow?.student_id;
  const subject: Subject | undefined = newRow?.subject ?? oldRow?.subject;
  if (!studentId || !subject) return map;
  if (eventType === 'DELETE') {
    if (!map[studentId]) return map;
    const inner = { ...map[studentId] };
    delete inner[subject];
    return { ...map, [studentId]: inner };
  }
  if (!newRow) return map;
  return { ...map, [studentId]: { ...(map[studentId] ?? {}), [subject]: mapRow(newRow) } };
}

export interface StudentMetaState {
  taskCompletionCounts: Record<string, number>;
  toolUsage: Record<string, ToolKey[]>;
  correctionsCount: Record<string, number>;
  scratchText: Record<string, string>;
  onboardedIds: string[];
  weeklyPlanApplied: Record<string, Partial<Record<Subject, string>>>;
  badgeCounters: Record<string, BadgeCounters>;
}

export function applyStudentMetaRow(
  current: StudentMetaState,
  eventType: ChangeEvent,
  newRow: Row | null,
  oldRow: Row | null,
): StudentMetaState {
  const studentId: string | undefined = newRow?.student_id ?? oldRow?.student_id;
  if (!studentId) return current;

  const taskCompletionCounts = { ...current.taskCompletionCounts };
  for (const k of Object.keys(taskCompletionCounts)) {
    if (k.startsWith(`${studentId}:`)) delete taskCompletionCounts[k];
  }

  if (eventType === 'DELETE') {
    const toolUsage = { ...current.toolUsage };
    delete toolUsage[studentId];
    const correctionsCount = { ...current.correctionsCount };
    delete correctionsCount[studentId];
    const scratchText = { ...current.scratchText };
    delete scratchText[studentId];
    const weeklyPlanApplied = { ...current.weeklyPlanApplied };
    delete weeklyPlanApplied[studentId];
    const badgeCounters = { ...current.badgeCounters };
    delete badgeCounters[studentId];
    return {
      taskCompletionCounts,
      toolUsage,
      correctionsCount,
      scratchText,
      onboardedIds: current.onboardedIds.filter((id) => id !== studentId),
      weeklyPlanApplied,
      badgeCounters,
    };
  }

  if (!newRow) return current;
  for (const [taskId, count] of Object.entries(newRow.task_completion_counts ?? {})) {
    taskCompletionCounts[`${studentId}:${taskId}`] = count as number;
  }
  const onboardedIds = newRow.onboarded
    ? current.onboardedIds.includes(studentId)
      ? current.onboardedIds
      : [...current.onboardedIds, studentId]
    : current.onboardedIds.filter((id) => id !== studentId);

  return {
    taskCompletionCounts,
    toolUsage: { ...current.toolUsage, [studentId]: newRow.tool_usage ?? [] },
    correctionsCount: { ...current.correctionsCount, [studentId]: newRow.corrections_count ?? 0 },
    scratchText: { ...current.scratchText, [studentId]: newRow.scratch_text ?? '' },
    onboardedIds,
    weeklyPlanApplied: { ...current.weeklyPlanApplied, [studentId]: newRow.weekly_plan_applied ?? {} },
    badgeCounters: { ...current.badgeCounters, [studentId]: newRow.badge_counters ?? emptyBadgeCounters() },
  };
}

export { rowToStudent, rowToProgress, rowToHelpPing, rowToOffscreenReview, rowToQuizAttempt, rowToBadge, rowToBadgeEarn, rowToBreakPoolItem, rowToQuestionSet, rowToActivity, rowToTemplate, rowToWeeklyScheduleEntry, rowToAssignment, rowToTransaction, rowToAnnotation, annotationKey, rowToSbResponse, sbResponseKey, rowToChatMessage, rowToNote, rowToMarketplaceItem, rowToLiteracyFocusSet, rowToWorldObject, rowToWallSegment, rowToFocus, rowToStudentFeedback, rowToQuizStruggle, rowToGroundPatch, rowToStudentPet, rowToHomeRoom, rowToCinemaVideo, rowToScratchGame, rowToMusicTrack, rowToFarmerMarketOffer, rowToSavedWhiteboard, rowToSelCheckIn };

export interface RealtimeHandlers {
  onStudent: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onRotation: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onProgress: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onHelpPing: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onStudentFeedback: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onQuizStruggle: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onSelCheckIn: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onGroundPatch: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onStudentPet: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onHomeRoom: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onOffscreenReview: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onQuizAttempt: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onBadge: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onBadgeEarn: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onBreakPoolItem: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onQuestionSet: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onRotationMode: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onStudentMeta: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onActivity: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onTemplate: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onWeeklySchedule: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onAssignment: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onLiteracyFocusSet: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onTransaction: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onAnnotation: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onSbResponse: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onChatMessage: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onNote: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onSavedWhiteboard: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onMarketplaceItem: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onAppSettings: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onWorldObject: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onWallSegment: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onFocus: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onCinemaVideo: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onScratchGame: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onMusicTrack: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
  onFarmerMarketOffer: (e: ChangeEvent, n: Row | null, o: Row | null) => void;
}

export function subscribeRealtime(handlers: RealtimeHandlers): () => void {
  if (!isSupabaseConfigured) return () => {};

  type Payload = { eventType: ChangeEvent; new: Row; old: Row };
  const wire = (handler: (e: ChangeEvent, n: Row | null, o: Row | null) => void) =>
    (payload: Payload) => {
      const n = Object.keys(payload.new ?? {}).length ? payload.new : null;
      const o = Object.keys(payload.old ?? {}).length ? payload.old : null;
      handler(payload.eventType, n, o);
    };

  const channel = supabase
    .channel('iwd-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, wire(handlers.onStudent))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rotations' }, wire(handlers.onRotation))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'subject_progress' }, wire(handlers.onProgress))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'help_pings' }, wire(handlers.onHelpPing))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'student_feedback' }, wire(handlers.onStudentFeedback))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_struggles' }, wire(handlers.onQuizStruggle))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sel_check_ins' }, wire(handlers.onSelCheckIn))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ground_patches' }, wire(handlers.onGroundPatch))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'student_pets' }, wire(handlers.onStudentPet))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'home_rooms' }, wire(handlers.onHomeRoom))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'offscreen_reviews' }, wire(handlers.onOffscreenReview))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, wire(handlers.onQuizAttempt))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'badges' }, wire(handlers.onBadge))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'badge_earns' }, wire(handlers.onBadgeEarn))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'break_pool_items' }, wire(handlers.onBreakPoolItem))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'question_sets' }, wire(handlers.onQuestionSet))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rotation_modes' }, wire(handlers.onRotationMode))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'student_meta' }, wire(handlers.onStudentMeta))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'activity_library' }, wire(handlers.onActivity))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_templates' }, wire(handlers.onTemplate))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'weekly_schedule' }, wire(handlers.onWeeklySchedule))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'assignments' }, wire(handlers.onAssignment))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'literacy_focus_sets' }, wire(handlers.onLiteracyFocusSet))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, wire(handlers.onTransaction))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'article_annotations' }, wire(handlers.onAnnotation))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sentence_builder_responses' }, wire(handlers.onSbResponse))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, wire(handlers.onChatMessage))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, wire(handlers.onNote))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'saved_whiteboards' }, wire(handlers.onSavedWhiteboard))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'marketplace_items' }, wire(handlers.onMarketplaceItem))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, wire(handlers.onAppSettings))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'world_objects' }, wire(handlers.onWorldObject))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'wall_segments' }, wire(handlers.onWallSegment))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'focuses' }, wire(handlers.onFocus))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cinema_videos' }, wire(handlers.onCinemaVideo))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'scratch_games' }, wire(handlers.onScratchGame))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'music_tracks' }, wire(handlers.onMusicTrack))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'farmer_market_offers' }, wire(handlers.onFarmerMarketOffer))
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
