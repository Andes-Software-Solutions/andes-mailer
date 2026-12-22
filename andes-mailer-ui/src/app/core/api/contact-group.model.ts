export interface ContactGroupSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly memberCount: number;
  /** The first few members: a display name, or the address of someone outside the directory. */
  readonly memberPreview: readonly string[];
  readonly createdByName: string;
  readonly dateCreated: string;
  readonly dateModified: string | null;
}

export interface ContactGroupMember {
  readonly address: string;
  readonly displayName: string | null;
  readonly userId: string | null;
}

export interface ContactGroup {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly members: readonly ContactGroupMember[];
  readonly dateCreated: string;
  readonly dateModified: string | null;
  readonly version: string;
}

export interface CreateContactGroupRequest {
  readonly name: string;
  readonly description: string | null;
  readonly members: readonly { readonly address: string }[];
}

export interface UpdateContactGroupRequest extends CreateContactGroupRequest {
  readonly version: string;
}
