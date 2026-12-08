import express from 'express';
import { createClient } from '../supabase/client.js';

const router = express.Router();

// Получить данные пользователя
router.get('/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const supabase = createClient();

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('wallet_address', address)
      .maybeSingle();

    if (error) {
      console.error('Supabase error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      // Создаём нового пользователя
      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert({
          wallet_address: address,
          balance: 0,
          level: 1,
          total_score: 0,
          created_at: new Date().toISOString()
        })
        .select()
        .maybeSingle();

      if (insertError) {
        console.error('Insert error:', insertError);
        return res.status(500).json({ error: 'Failed to create user' });
      }

      return res.json(newUser);
    }

    res.json(data);
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Обновить данные пользователя
router.put('/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const { balance, level, totalScore, dnaStats } = req.body;

    if (!address) {
      return res.status(400).json({ error: 'Missing wallet address' });
    }

    const supabase = createClient();

    const updates = {};
    if (balance !== undefined) updates.balance = balance;
    if (level !== undefined) updates.level = level;
    if (totalScore !== undefined) updates.total_score = totalScore;

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('wallet_address', address)
      .select()
      .maybeSingle();

    if (error) {
      console.error('Update error:', error);
      return res.status(500).json({ error: 'Failed to update user' });
    }

    // Обновляем статистику ДНК, если передана
    if (dnaStats && dnaStats.mutation_count !== undefined) {
      const { error: dnaError } = await supabase
        .from('player_dna')
        .update({ mutation_count: dnaStats.mutation_count })
        .eq('wallet_address', address);

      if (dnaError) {
        console.error('DNA update error:', dnaError);
      }
    }

    res.json(data);
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Начислить баллы пользователю
router.post('/:address/points', async (req, res) => {
  try {
    const { address } = req.params;
    const { points, type } = req.body;

    if (!address || points === undefined || !type) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Получаем текущего пользователя
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('wallet_address', address)
      .maybeSingle();

    if (fetchError || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Обновляем баланс и счёт
    const newBalance = user.balance + points;
    const newTotalScore = user.total_score + points;

    // Проверяем, нужно ли повысить уровень (каждые 100 очков)
    let newLevel = user.level;
    if (newTotalScore >= user.level * 500) {
      newLevel = user.level + 1;
    }

    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({
        balance: newBalance,
        level: newLevel,
        total_score: newTotalScore
      })
      .eq('wallet_address', address)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ error: 'Failed to update user' });
    }

    res.json({
      success: true,
      user: updated,
      pointsAdded: points,
      newBalance,
      newLevel
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
