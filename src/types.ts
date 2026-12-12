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
};
export type Snapshot = {
  user: User;
  courses: Course[];
  materials: Material[];
  attempts: Attempt[];
  topics: Topic[];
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
