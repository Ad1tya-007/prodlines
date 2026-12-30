import type { SupabaseClient } from '@supabase/supabase-js';
import { sendStatsSyncedEmail } from '@/lib/email';
import { sendDiscordWebhook } from '@/lib/discord';
import { sendSlackWebhook } from '@/lib/slack';

export async function notifyStatsSynced(
  supabase: SupabaseClient,
  user: { id: string; email?: string | null },
  owner: string,
  repo: string,
  branch: string,
): Promise<void> {
  const fullName = `${owner}/${repo}`;
  await supabase.from('notifications').insert({
    user_id: user.id,
    type: 'github_stats_synced',
    message: `Stats synced for ${fullName}`,
    metadata: { owner, repo, branch },
    seen: false,
  });

  const { data: userSettings } = await supabase
    .from('user_settings')
    .select(
      'email_notifications, slack_notifications, slack_webhook_url, discord_notifications, discord_webhook_url',
    )
    .eq('id', user.id)
    .single();

  if (userSettings?.slack_notifications && userSettings?.slack_webhook_url) {
    await sendSlackWebhook(
      userSettings.slack_webhook_url,
      `📊 *Stats synced*\nYour GitHub stats have been synced for *${fullName}*.\nView your updated leaderboard in ProdLines.`,
    );
  }

  if (userSettings?.email_notifications) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single();
    const recipientEmail = user.email ?? profile?.email ?? null;
    if (recipientEmail) {
      await sendStatsSyncedEmail(recipientEmail, fullName);
    }
  }

  if (userSettings?.discord_notifications && userSettings?.discord_webhook_url) {
    await sendDiscordWebhook(
      userSettings.discord_webhook_url,
      `📊 **Stats synced**\nYour GitHub stats have been synced for **${fullName}**.\nView your updated leaderboard in ProdLines.`,
    );
  }
}
