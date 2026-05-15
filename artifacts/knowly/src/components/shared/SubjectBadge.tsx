import { Calculator, FlaskConical, Book, Globe, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const SUBJECTS = [
  { id: "math", label: "Math", icon: Calculator, color: "text-blue-500", bg: "bg-blue-50", border: "border-blue-200" },
  { id: "science", label: "Science", icon: FlaskConical, color: "text-green-500", bg: "bg-green-50", border: "border-green-200" },
  { id: "english", label: "English", icon: Book, color: "text-amber-500", bg: "bg-amber-50", border: "border-amber-200" },
  { id: "history", label: "History", icon: Globe, color: "text-purple-500", bg: "bg-purple-50", border: "border-purple-200" },
  { id: "other", label: "Other", icon: Sparkles, color: "text-slate-500", bg: "bg-slate-50", border: "border-slate-200" },
];

export function getSubjectDetails(subjectId: string) {
  return SUBJECTS.find(s => s.id === subjectId.toLowerCase()) || SUBJECTS[4];
}

interface SubjectBadgeProps {
  subject: string;
  className?: string;
}

export function SubjectBadge({ subject, className = "" }: SubjectBadgeProps) {
  const details = getSubjectDetails(subject);
  const Icon = details.icon;
  
  return (
    <Badge variant="outline" className={`${details.bg} ${details.color} ${details.border} flex items-center gap-1.5 px-2.5 py-1 ${className}`}>
      <Icon className="w-3.5 h-3.5" />
      <span className="capitalize">{details.label}</span>
    </Badge>
  );
}
