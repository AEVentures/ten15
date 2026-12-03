CREATE INDEX IF NOT EXISTS idx_members_tenant_status ON members(tenant_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_members_group ON members(group_id, status);
CREATE INDEX IF NOT EXISTS idx_intakes_tenant_status ON intakes(tenant_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_prayer_requests_member ON prayer_requests(member_id, created_at);
CREATE INDEX IF NOT EXISTS idx_prayer_updates_request ON prayer_updates(request_id, created_at);
CREATE INDEX IF NOT EXISTS idx_testimonies_tenant_status ON testimonies(tenant_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_resources_tenant_sort ON resources(tenant_id, sort_order);
