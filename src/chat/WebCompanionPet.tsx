import { useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CompanionPet } from '../../../../shared/companionPet/CompanionPet';
import { connectedPetTasks } from '../../../../shared/companionPet/taskItems';
import { newestReply } from '../../../../shared/companionPet/reply';
import { usePetReply } from '../../../../shared/companionPet/usePetReply';
import type { CompanionPetItem } from '../../../../shared/companionPet/types';
import type { ChatController } from '../../../../shared/remote-chat/client/controller';
import { useLanguage } from '../../../../shared/localization/browserClient';
import { petText } from '../i18n/petText';
import './webCompanionPet.css';

export interface PetComputer {
  deviceId: string;
  name: string;
  controller: ChatController;
}

type DeviceTask = CompanionPetItem & { deviceId: string; threadId: string };
const subscribeUnavailable = () => () => {};

function useSelectedPetUsage(computer: PetComputer | undefined) {
  const controller = computer?.controller;
  const ready = useSyncExternalStore(controller?.subscribe ?? subscribeUnavailable,
    () => controller?.snapshot().ready ?? false);
  return useMemo(() => controller && ready ? { read: controller.readPetUsage,
    refresh: controller.refreshPetUsage, subscribe: controller.guiAccounts.subscribe } : undefined, [controller, ready]);
}

function observeTasks(computers: readonly PetComputer[], language: ReturnType<typeof useLanguage>) {
  let snapshots: ReturnType<ChatController['snapshot']>[] = [];
  let previous: DeviceTask[] = [];
  const read = () => {
    const next = computers.map(({ controller }) => controller.snapshot());
    if (next.every((state, index) => state === snapshots[index])) return previous;
    snapshots = next;
    const tasks = computers.flatMap(({ deviceId, name, controller }, index) => {
      const state = snapshots[index];
      return connectedPetTasks(controller, state).map(task => ({
        ...task, deviceId, threadId: task.id, id: JSON.stringify([deviceId, task.id]),
        title: computers.length > 1 ? petText(language, 'companionPet.taskOnDevice', { title: task.title, device: name })
          : task.title,
      }));
    });
    if (previous.length !== tasks.length || tasks.some((task, index) => {
      const old = previous[index];
      return task.id !== old.id || task.title !== old.title || task.status !== old.status
        || task.updatedAt !== old.updatedAt || task.completedTurn !== old.completedTurn || task.replyOnly !== old.replyOnly;
    })) previous = tasks;
    return previous;
  };
  const subscribe = (changed: () => void) => {
    const stops = computers.map(({ controller }) => controller.subscribe(changed));
    return () => stops.forEach(stop => stop());
  };
  return { read, subscribe };
}

export default function WebCompanionPet({ computers, selectedDeviceId, open }: {
  computers: readonly PetComputer[];
  selectedDeviceId?: string;
  open: (deviceId: string, threadId: string) => void;
}) {
  const language = useLanguage();
  const store = useMemo(() => observeTasks(computers, language), [computers, language]);
  const tasks = useSyncExternalStore(store.subscribe, store.read);
  const selected = computers.find(computer => computer.deviceId === selectedDeviceId);
  const usageSource = useSelectedPetUsage(selected);
  const candidate = newestReply(tasks);
  const source = computers.find(computer => computer.deviceId === candidate?.deviceId)?.controller;
  const { reply, send } = usePetReply(candidate, candidate?.threadId, source);
  const openTask = (item: CompanionPetItem) => {
    const target = tasks.find(task => task.id === item.id);
    if (target) open(target.deviceId, target.threadId);
  };
  return createPortal(<CompanionPet items={tasks} onOpen={openTask} usageSource={usageSource} usageSourceName={selected?.name}
    language={language} reply={reply} onReply={send}
    t={(key, values) => petText(language, key, values)} />, document.body);
}
