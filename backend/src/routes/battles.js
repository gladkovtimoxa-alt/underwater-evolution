import express from 'express';
import { createClient } from '../supabase/client.js';

const router = express.Router();

// Создать PvP очередь для игрока
router.post('/enqueue', async (req, res) => {
  try {
    const { walletAddress, dna, power } = req.body;

    if (!walletAddress || !dna) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Проверяем наличие в очереди
    const { data: existing, error: checkError } = await supabase
      .from('battle_queue')
      .select('*')
      .eq('wallet_address', walletAddress)
      .eq('status', 'waiting')
      .maybeSingle();

    if (checkError) {
      console.error('Check error:', checkError);
      return res.status(500).json({ error: 'Database error' });
    }

    if (existing) {
      // Уже в очереди
      return res.json({
        success: true,
        message: 'Already in queue',
        queueEntry: existing
      });
    }

    // Добавляем в очередь
    const { data, error } = await supabase
      .from('battle_queue')
      .insert({
        wallet_address: walletAddress,
        dna: JSON.stringify(dna),
        power,
        status: 'waiting',
        created_at: new Date().toISOString()
      })
      .select()
      .maybeSingle();

    if (error) {
      console.error('Insert error:', error);
      return res.status(500).json({ error: 'Failed to join queue' });
    }

    res.json({
      success: true,
      queueEntry: data
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Покинуть очередь
router.post('/leave', async (req, res) => {
  try {
    const { walletAddress } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    const { error } = await supabase
      .from('battle_queue')
      .delete()
      .eq('wallet_address', walletAddress)
      .eq('status', 'waiting');

    if (error) {
      console.error('Delete error:', error);
      return res.status(500).json({ error: 'Failed to leave queue' });
    }

    res.json({ success: true, message: 'Removed from queue' });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Получить текущую очередь
router.get('/queue', async (req, res) => {
  try {
    const supabase = createClient();

    const { data, error } = await supabase
      .from('battle_queue')
      .select('*')
      .eq('status', 'waiting')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Select error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({
      count: data?.length || 0,
      queue: data || []
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Создать битву между двумя игроками
router.post('/start', async (req, res) => {
  try {
    const { player1Address, player2Address } = req.body;

    if (!player1Address || !player2Address) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Получаем данные игроков из очереди
    const { data: queueData, error: queueError } = await supabase
      .from('battle_queue')
      .select('*')
      .in('wallet_address', [player1Address, player2Address])
      .eq('status', 'waiting');

    if (queueError || !queueData || queueData.length < 2) {
      return res.status(404).json({ error: 'Players not found in queue' });
    }

    // Получаем ДНК игроков
    const { data: dnaData, error: dnaError } = await supabase
      .from('player_dna')
      .select('*')
      .in('wallet_address', [player1Address, player2Address]);

    if (dnaError || !dnaData || dnaData.length < 2) {
      return res.status(404).json({ error: 'Player DNA not found' });
    }

    // Генерируем battleId
    const { v4: uuidv4 } = await import('uuid');
    const battleId = `battle_${uuidv4().slice(0, 8)}`;

    // Создаём запись о битве
    const { data: battle, error: battleError } = await supabase
      .from('battles')
      .insert({
        battle_id: battleId,
        player1_address: player1Address,
        player2_address: player2Address,
        player1_dna: JSON.parse(dnaData.find(d => d.wallet_address === player1Address).genes),
        player2_dna: JSON.parse(dnaData.find(d => d.wallet_address === player2Address).genes),
        status: 'active',
        winner: null,
        started_at: new Date().toISOString()
      })
      .select()
      .maybeSingle();

    if (battleError) {
      console.error('Battle insert error:', battleError);
      return res.status(500).json({ error: 'Failed to create battle' });
    }

    // Удаляем игроков из очереди
    await supabase
      .from('battle_queue')
      .delete()
      .in('wallet_address', [player1Address, player2Address]);

    res.json({
      success: true,
      battleId: battle.battle_id,
      player1: {
        address: player1Address,
        dna: JSON.parse(dnaData.find(d => d.wallet_address === player1Address).genes),
        power: dnaData.find(d => d.wallet_address === player1Address).power
      },
      player2: {
        address: player2Address,
        dna: JSON.parse(dnaData.find(d => d.wallet_address === player2Address).genes),
        power: dnaData.find(d => d.wallet_address === player2Address).power
      }
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Завершить битву и определить победителя
router.post('/complete', async (req, res) => {
  try {
    const { battleId, winnerAddress } = req.body;

    if (!battleId || !winnerAddress) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Получаем битву
    const { data: battle, error: battleError } = await supabase
      .from('battles')
      .select('*')
      .eq('battle_id', battleId)
      .maybeSingle();

    if (battleError || !battle) {
      return res.status(404).json({ error: 'Battle not found' });
    }

    // Определяем проигравшего
    const loserAddress = battle.player1_address === winnerAddress
      ? battle.player2_address
      : battle.player1_address;

    // Завершаем битву
    const { data: updated, error: updateError } = await supabase
      .from('battles')
      .update({
        status: 'completed',
        winner: winnerAddress,
        loser: loserAddress,
        completed_at: new Date().toISOString()
      })
      .eq('battle_id', battleId)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ error: 'Failed to complete battle' });
    }

    // Обновляем счёт игроков (для MVP начисляем фиксированные очки)
    const winnerPoints = 100;
    const loserPoints = 25;

    res.json({
      success: true,
      battle: updated,
      winner: {
        address: winnerAddress,
        points: winnerPoints
      },
      loser: {
        address: loserAddress,
        points: loserPoints
      }
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
