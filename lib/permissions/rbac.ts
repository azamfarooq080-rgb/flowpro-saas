export type CompanyRole = "owner" | "admin" | "manager" | "employee";

const ROLE_RANK: Record<CompanyRole, number> = {
  employee: 1,
  manager: 2,
  admin: 3,
  owner: 4,
};

export type Permission =
  | "documents:read"
  | "documents:upload"
  | "documents:review"
  | "documents:delete"
  | "invoices:edit"
  | "invoices:approve"
  | "inbox:read"
  | "inbox:classify"
  | "inbox:approve_reply"
  | "assistant:use"
  | "assistant:resolve_handoff"
  | "workflows:read"
  | "workflows:manage"
  | "workflows:run"
  | "reports:read"
  | "reports:export"
  | "team:read"
  | "team:manage"
  | "billing:read"
  | "billing:manage"
  | "settings:read"
  | "settings:manage"
  | "admin:access";

const PERMISSION_MIN_ROLE: Record<Permission, CompanyRole> = {
  "documents:read": "employee",
  "documents:upload": "employee",
  "documents:review": "manager",
  "documents:delete": "admin",
  "invoices:edit": "manager",
  "invoices:approve": "manager",
  "inbox:read": "employee",
  "inbox:classify": "employee",
  "inbox:approve_reply": "manager",
  "assistant:use": "employee",
  "assistant:resolve_handoff": "manager",
  "workflows:read": "employee",
  "workflows:manage": "manager",
  "workflows:run": "employee",
  "reports:read": "employee",
  "reports:export": "manager",
  "team:read": "employee",
  "team:manage": "admin",
  "billing:read": "admin",
  "billing:manage": "owner",
  "settings:read": "employee",
  "settings:manage": "admin",
  "admin:access": "admin",
};

export function hasRoleAtLeast(role: CompanyRole, minimum: CompanyRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function hasPermission(role: CompanyRole, permission: Permission): boolean {
  const required = PERMISSION_MIN_ROLE[permission];
  return hasRoleAtLeast(role, required);
}

export function assertPermission(role: CompanyRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new AuthorizationError(
      `Insufficient permissions: requires ${PERMISSION_MIN_ROLE[permission]} role or higher for ${permission}`
    );
  }
}

export class AuthorizationError extends Error {
  status = 403;
  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export class AuthenticationError extends Error {
  status = 401;
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}
