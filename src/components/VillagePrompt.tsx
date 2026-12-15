import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useMyVillage } from '../hooks/useMyVillage';
import VillagePickerModal from './VillagePickerModal';

/** Один раз за запуск просит клиента без села выбрать его: от села зависит цена доставки. */
export default function VillagePrompt() {
  const { user } = useAuth();
  const { villageId, isLoaded, setVillage } = useMyVillage();
  const [dismissed, setDismissed] = useState(false);

  const visible = !!user && user.role === 'USER' && isLoaded && !villageId && !dismissed;

  return (
    <VillagePickerModal
      visible={visible}
      selectedId={villageId}
      onSelect={setVillage}
      onClose={() => setDismissed(true)}
      title="Где вы живёте?"
      subtitle="Выберите село — от него зависит стоимость доставки. Изменить можно в профиле."
      closeLabel="Позже"
    />
  );
}
