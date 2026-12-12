export type Lang = 'mk' | 'sq' | 'en';
export type Role = 'teacher' | 'student';
export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  lang: Lang;
  active: number;
  student_id?: string | null;
  avatar?: string | null;
  bio?: string;
  profile_summary?: string;
  interests?: string[];
  beyond_curriculum?: string[];
  help_needs?: string[];
  summary_updated_at?: string | null;
  office_hours?: string;
  networking_opt_in?: boolean;
};
export type Course = {
  id: number;
  title: string;
  title_sq: string;
  title_en?: string;
  description: string;
  description_sq: string;
  description_en?: string;
  subject: string;
  level: string;
  color: string;
  owner: number;
  enrolled: boolean;
  students: number;
  materials: number;
};
export type Question = {
  prompt: string;
  type: 'choice' | 'boolean' | 'short';
  options: string[];
  answer?: string;
  explanation?: string;
  difficulty: string;
  points: number;
};
export type Content = { lesson: string; exercises: string; notes: string; quiz: Question[] };
export type Material = {
  id: number;
  course_id: number;
  title: string;
  lang: Lang;
  shared: number;
  source: string;
  content: Content;
  config: Record<string, string>;
  created_at: string;
};
export type Attempt = {
  id: number;
  title: string;
  course_id: number;
  score: number;
  duration: number;
  difficulty: string;
  created_at: string;
  name?: string;
  feedback?: { correct: boolean; answer: string; explanation: string }[];
};
export type Topic = {
  course_id: number;
  title: string;
  title_sq: string;
  title_en?: string;
  score: number;
  attempts: number;
  difficulty: string;
  mistakes: number;
  predictedGrade?: number;
  readyForExam?: boolean;
};
export type CourseReadiness = {
  course_id: number;
  title: string;
  title_sq: string;
  title_en?: string;
  subject: string;
  teacher_id: number;
  teacher_name: string;
  score: number;
  attempts: number;
  mistakes: number;
  difficulty: string;
  predictedGrade: number;
  readyForExam: boolean;
  status: 'not_started' | 'gap' | 'review' | 'ready' | 'mastered';
};
export type ReadinessSummary = {
  overallReadiness: number;
  predictedGrade: number;
  readyForExam: boolean;
  assessedCourses: number;
  totalCourses: number;
  courses: CourseReadiness[];
};
export type Citation = {
  materialId: number;
  courseId: number;
  courseTitle: string;
  title: string;
  excerpt: string;
  similarity: number;
};
export type ProfileSignals = {
  detectedInterests?: string[];
  detectedHelpNeeds?: string[];
  beyondCurriculumTopics?: string[];
  updatedProfileSummary?: string | null;
};
export type NetworkProfile = User & {
  bio: string;
  profile_summary: string;
  interests: string[];
  beyond_curriculum: string[];
  help_needs: string[];
  summary_updated_at: string | null;
  office_hours: string;
  networking_opt_in: boolean;
  strengths: CourseReadiness[];
  gaps: CourseReadiness[];
  readiness: ReadinessSummary | null;
};
export type MatchType = 'peer_help' | 'shared_interest' | 'teacher_support' | 'teacher_advanced';
export type NetworkMatch = {
  matchType: MatchType;
  targetUser: User;
  score: number;
  isMutual?: boolean;
  theyCanHelpMe?: {
    courseId: number;
    title: string;
    title_sq: string;
    title_en?: string;
    myScore: number;
    theirScore: number;
  }[];
  iCanHelpThem?: {
    courseId: number;
    title: string;
    title_sq: string;
    title_en?: string;
    myScore: number;
    theirScore: number;
  }[];
  gapCourses?: {
    courseId: number;
    title: string;
    title_sq: string;
    title_en?: string;
    myScore?: number;
    studentScore?: number;
  }[];
  sharedTags?: string[];
  reasonMk: string;
  reasonSq: string;
  reasonEn: string;
  connection: { connectionId: number; status: string } | null;
};
export type NetworkConnection = {
  id: number;
  from_user_id: number;
  to_user_id: number;
  match_type: MatchType;
  reason: string;
  status: string;
  from_name: string;
  from_role: Role;
  to_name: string;
  to_role: Role;
  last_message: string | null;
  last_message_id?: number | null;
  last_sender_id?: number | null;
  last_sender_name?: string | null;
  last_message_at?: string | null;
  message_count: number;
  unread_count?: number;
  created_at: string;
};
export type DirectMessage = {
  id: number;
  connection_id: number;
  sender_id: number;
  sender_name: string;
  sender_role: Role;
  content: string;
  created_at: string;
};
export type ChatSessionSummary = {
  id: number;
  user_id: number;
  course_id: number | null;
  title: string;
  mode: 'socratic' | 'direct';
  course_title: string | null;
  course_title_sq: string | null;
  course_title_en?: string | null;
  message_count: number;
  last_message: string | null;
  created_at: string;
  updated_at: string;
};
export type Snapshot = {
  user: User;
  courses: Course[];
  materials: Material[];
  attempts: Attempt[];
  topics: Topic[];
  readiness: ReadinessSummary | null;
  users: User[];
  aiConfigured: boolean;
};
export async function api<T = any>(path: string, data?: unknown, method?: string): Promise<T> {
  const response = await fetch('/api' + path, {
    method: method || (data ? 'POST' : 'GET'),
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'request_failed');
  return body;
}
