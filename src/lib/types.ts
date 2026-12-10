export type PublicUser = {
  id: string;
  name: string;
  imageUrl: string | null;
  bio: string;
};

export type SessionUser = PublicUser & {
  email: string;
  familyId: string;
  familyName: string;
  joinCode: string;
};
