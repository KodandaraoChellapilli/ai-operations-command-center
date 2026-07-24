export type RoleType = "Admin" | "Manager" | "Employee";

export type User = {
  id: number;
  name: string;
  email: string;
  role: RoleType;
  organization_id: number;
  organization_name: string;
};

export type AuthTokenResponse = {
  access_token: string;
  token_type: "bearer";
  user: User;
};

export type RegisterRequest = {
  name: string;
  email: string;
  password: string;
  organization_name: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};
