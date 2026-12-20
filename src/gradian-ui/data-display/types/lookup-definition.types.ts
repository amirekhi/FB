export type LookupDefinitionName = string | Array<Record<string, string>>;

export type LookupDefinitionSlim = {
  id: string;
  name: LookupDefinitionName;
};
