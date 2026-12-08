import express from 'express';
import { createClient } from '../supabase/client.js';

const router = express.Router();

// Получить ДНК игрока по адресу кошелька
router.get('/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const supabase = createClient();

    const { data, error } = await supabase
      .from('player_dna')
      .select('*')
      .eq('wallet_address', address)
      .maybeSingle();

    if (error) {
      console.error('Supabase error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      // Если ДНК не найдена, генерируем новую
      const dna = await import('../../frontend/src/utils/dna.js');
      const initialDna = dna.generateDna();

      // Сохраняем в базу
      const { data: newData, error: insertError } = await supabase
        .from('player_dna')
        .insert({
          wallet_address: address,
          genes: JSON.stringify(initialDna),
          power: dna.calculateCellPower(initialDna),
          stats: JSON.stringify(dna.getGeneStats(initialDna)),
          mutation_count: 0
        })
        .select()
        .maybeSingle();

      if (insertError) {
        console.error('Insert error:', insertError);
        return res.status(500).json({ error: 'Failed to create DNA record' });
      }

      return res.json({
        genes: initialDna,
        power: dna.calculateCellPower(initialDna),
        stats: dna.getGeneStats(initialDna),
        mutation_count: 0,
        isNew: true
      });
    }

    res.json({
      genes: JSON.parse(data.genes),
      power: data.power,
      stats: JSON.parse(data.stats),
      mutation_count: data.mutation_count || 0
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Сохранить ДНК игрока
router.post('/save', async (req, res) => {
  try {
    const { walletAddress, genes, power, stats, mutationCount } = req.body;

    if (!walletAddress || !genes) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const supabase = createClient();

    // Проверяем существующую запись
    const { data: existing, error: fetchError } = await supabase
      .from('player_dna')
      .select('id')
      .eq('wallet_address', walletAddress)
      .maybeSingle();

    if (fetchError) {
      console.error('Fetch error:', fetchError);
      return res.status(500).json({ error: 'Database error' });
    }

    const dnaData = {
      genes: JSON.stringify(genes),
      power,
      stats: JSON.stringify(stats || {}),
      mutation_count: mutationCount
    };

    let result;
    if (existing) {
      // Обновляем существующую запись
      ({ data: result, error: updateError } = await supabase
        .from('player_dna')
        .update(dnaData)
        .eq('id', existing.id)
        .select()
        .maybeSingle());
    } else {
      // Создаём новую запись
      dnaData.wallet_address = walletAddress;
      ({ data: result, error: insertError } = await supabase
        .from('player_dna')
        .insert(dnaData)
        .select()
        .maybeSingle());
    }

    if (updateError || insertError) {
      console.error('Save error:', updateError || insertError);
      return res.status(500).json({ error: 'Failed to save DNA' });
    }

    res.json({
      success: true,
      genes,
      power,
      stats: stats || {}
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Мутировать ДНК
router.post('/mutate', async (req, res) => {
  try {
    const { walletAddress } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'Missing wallet address' });
    }

    const supabase = createClient();

    // Получаем текущую ДНК
    const { data, error } = await supabase
      .from('player_dna')
      .select('*')
      .eq('wallet_address', walletAddress)
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'DNA record not found' });
    }

    const dna = await import('../../frontend/src/utils/dna.js');

    // Мутируем каждый ген
    const currentGenes = JSON.parse(data.genes);
    const mutatedGenes = currentGenes.map(gene => dna.mutateGene(gene));

    // Валидируем мутацию
    const validation = dna.validateDna(mutatedGenes);

    if (!validation.valid) {
      return res.status(400).json({
        error: 'Invalid DNA after mutation',
        errors: validation.errors
      });
    }

    // Обновляем в базе
    const { data: updated, error: updateError } = await supabase
      .from('player_dna')
      .update({
        genes: JSON.stringify(mutatedGenes),
        power: dna.calculateCellPower(mutatedGenes),
        stats: JSON.stringify(dna.getGeneStats(mutatedGenes)),
        mutation_count: (data.mutation_count || 0) + 1
      })
      .eq('id', data.id)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ error: 'Failed to save mutated DNA' });
    }

    res.json({
      success: true,
      genes: mutatedGenes,
      power: dna.calculateCellPower(mutatedGenes),
      stats: dna.getGeneStats(mutatedGenes),
      mutation_count: updated.mutation_count
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
