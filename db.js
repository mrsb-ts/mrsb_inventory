import { CONFIG } from './config.js';

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

export async function getItems() {
  const { data, error } = await sb.from('inventory_items').select('*').order('created_at', { ascending:false });
  if (error) throw error;
  return data || [];
}
export async function insertItem(item) {
  const { data, error } = await sb.from('inventory_items').insert(item).select().single();
  if (error) throw error;
  return data;
}
export async function updateItem(id, patch) {
  const { data, error } = await sb.from('inventory_items').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}
export async function deleteItem(id) {
  const { error } = await sb.from('inventory_items').delete().eq('id', id);
  if (error) throw error;
}
export async function getSetting(key) {
  const { data, error } = await sb.from('inventory_settings').select('value').eq('key', key).maybeSingle();
  if (error) throw error;
  return data?.value || null;
}
export async function saveSetting(key, value) {
  const { error } = await sb.from('inventory_settings').upsert({ key, value }, { onConflict:'key' });
  if (error) throw error;
}
