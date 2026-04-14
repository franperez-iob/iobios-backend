export class Project {
  id: string;
  name: string;
  description: string | null;
  client: string | null;
  color: string;
  isActive: boolean;
  ownerId: string | null;
  memberIds: string[];
  createdAt: Date;
  updatedAt: Date;
}
