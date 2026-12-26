export type Status = 'todo' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type IssueType = 'task' | 'story' | 'bug' | 'epic';
export type User = {id:number;name:string;email:string};
export type Project = {id:number;key:string;name:string;description:string;role:'owner'|'member'};
export type Member = User & {role:'owner'|'member'};
export type Sprint = {id:number;name:string;goal:string;status:'planned'|'active'|'completed';start_date:string|null;end_date:string|null};
export type Issue = {id:number;project_id:number;key:string;title:string;description:string;status:Status;priority:Priority;type:IssueType;assignee_id:number|null;assignee:User|null;reporter:User|null;sprint_id:number|null;story_points:number|null;due_date:string|null;created_at:string;updated_at:string};
export type IssueFields = Pick<Issue,'title'|'description'|'status'|'priority'|'type'|'assignee_id'|'sprint_id'|'story_points'|'due_date'>;
export type Comment = {id:number;body:string;author:User|null;created_at:string};
export type Activity = {id:string;kind:string;payload:Record<string,unknown>;created_at:string};
export const statuses: {id:Status;label:string}[] = [
  {id:'todo', label:'To do'}, {id:'in_progress',label:'In progress'}, {id:'review',label:'In review'}, {id:'done',label:'Done'}
];
export const priorities: Priority[] = ['low','medium','high','urgent'];
export const issueTypes: IssueType[] = ['task','story','bug','epic'];
export const titleCase = (value:string) => value.replaceAll('_',' ').replace(/^./, c => c.toUpperCase());
export const initial = (name:string) => name.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()).join('');
