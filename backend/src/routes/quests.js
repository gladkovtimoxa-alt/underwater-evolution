import express from 'express';
import { createClient } from '../supabase/client.js';

const router = express.Router();

// Получить все доступные квесты
router.get('/', async (req, res) => {
  try {
    const supabase = createClient();

    const { data, error } = await supabase
      .from('quests')
      .select('*')
      .order('difficulty', { ascending: true });

    if (error) {
      console.error('Supabase error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(data || []);
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Получить активный квест игрока
router.get('/active/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const supabase = createClient();

    const { data, error } = await supabase
      .from('player_quests')
      .select(`
        *,
        quest:quests(*)
      `)
      .eq('wallet_address', address)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      console.error('Supabase error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json(null);
    }

    res.json(data);
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Принять квест
router.post('/accept', async (req, res) => {
  try {
    const { walletAddress, questId } = req.body;

    if (!walletAddress || !questId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Проверяем наличие квеста
    const { data: quest, error: questError } = await supabase
      .from('quests')
      .select('*')
      .eq('id', questId)
      .maybeSingle();

    if (questError || !quest) {
      return res.status(404).json({ error: 'Quest not found' });
    }

    // Создаём запись о квесте игрока
    const { data, error } = await supabase
      .from('player_quests')
      .insert({
        wallet_address: walletAddress,
        quest_id: questId,
        status: 'active',
        progress: 0,
        started_at: new Date().toISOString()
      })
      .select()
      .maybeSingle();

    if (error) {
      console.error('Insert error:', error);
      return res.status(500).json({ error: 'Failed to accept quest' });
    }

    res.json({
      success: true,
      playerQuest: data,
      quest
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Обновить прогресс квеста
router.post('/progress', async (req, res) => {
  try {
    const { walletAddress, questId, progress } = req.body;

    if (!walletAddress || !questId || progress === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Получаем текущую запись
    const { data, error } = await supabase
      .from('player_quests')
      .select('*')
      .eq('wallet_address', walletAddress)
      .eq('quest_id', questId)
      .eq('status', 'active')
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Active quest not found' });
    }

    // Обновляем прогресс
    const { data: updated, error: updateError } = await supabase
      .from('player_quests')
      .update({ progress })
      .eq('id', data.id)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ error: 'Failed to update progress' });
    }

    // Проверяем, завершился ли квест
    const quest = await supabase
      .from('quests')
      .select('reward_amount')
      .eq('id', questId)
      .single();

    let result;
    if (progress >= 100) {
      // Квест завершён - начисляем награду и обновляем статус
      const { data: rewardData, error: rewardError } = await supabase
        .from('player_quests')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          progress: 100
        })
        .eq('id', updated.id)
        .select()
        .maybeSingle();

      if (rewardError) {
        console.error('Reward error:', rewardError);
        return res.status(500).json({ error: 'Failed to complete quest' });
      }

      result = rewardData;
    } else {
      result = updated;
    }

    res.json({
      success: true,
      playerQuest: result
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Завершить квест принудительно
router.post('/complete', async (req, res) => {
  try {
    const { walletAddress, questId } = req.body;

    if (!walletAddress || !questId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Получаем текущую запись
    const { data, error } = await supabase
      .from('player_quests')
      .select('*')
      .eq('wallet_address', walletAddress)
      .eq('quest_id', questId)
      .eq('status', 'active')
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Active quest not found' });
    }

    // Завершаем квест
    const { data: completed, error: updateError } = await supabase
      .from('player_quests')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        progress: 100
      })
      .eq('id', data.id)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ error: 'Failed to complete quest' });
    }

    // Получаем награду
    const { data: rewardData, error: rewardError } = await supabase
      .from('quests')
      .select('reward_amount, reward_currency')
      .eq('id', questId)
      .single();

    if (rewardError) {
      console.error('Reward fetch error:', rewardError);
      return res.status(500).json({ error: 'Failed to fetch reward' });
    }

    res.json({
      success: true,
      playerQuest: completed,
      reward: rewardData
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
