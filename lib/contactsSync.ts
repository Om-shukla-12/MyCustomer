import { Contact, ContactField, getPermissionsAsync, requestPermissionsAsync } from 'expo-contacts';

import { phoneMatchSuffix } from '@/lib/phone';

export const USE_DEVICE_CONTACTS_KEY = 'useDeviceContacts';

export async function ensureContactsPermission(): Promise<boolean> {
  try {
    const { granted } = await requestPermissionsAsync();
    return granted;
  } catch (err) {
    console.warn('Failed to request contacts permission:', err);
    return false;
  }
}

async function hasContactsPermission(): Promise<boolean> {
  try {
    const { granted } = await getPermissionsAsync();
    return granted;
  } catch (err) {
    console.warn('Failed to check contacts permission:', err);
    return false;
  }
}

export async function findDeviceContactByPhone(phoneDigits: string): Promise<{ id: string; name: string } | null> {
  const targetSuffix = phoneMatchSuffix(phoneDigits);
  if (targetSuffix.length < 10) return null;

  const granted = await hasContactsPermission();
  if (!granted) {
    console.warn('Skipping device contact lookup: contacts permission not granted.');
    return null;
  }

  try {
    const contacts = await Contact.getAllDetails([ContactField.FULL_NAME, ContactField.PHONES]);
    for (const contact of contacts) {
      const match = (contact.phones ?? []).some((p) => {
        const candidateSuffix = phoneMatchSuffix(p.number ?? '');
        return candidateSuffix.length >= 10 && candidateSuffix === targetSuffix;
      });
      if (match && contact.fullName) {
        return { id: contact.id, name: contact.fullName };
      }
    }
    return null;
  } catch (err) {
    console.warn('Failed to search device contacts by phone:', err);
    return null;
  }
}

export async function syncCustomerToContacts(params: {
  nativeContactId: string | null;
  name: string;
  primaryMobile: string;
  additionalNumbers: { phoneNumber: string; label: string }[];
}): Promise<string | null> {
  const granted = await hasContactsPermission();
  if (!granted) {
    console.warn('Skipping device contact sync: contacts permission not granted.');
    return params.nativeContactId;
  }

  const phones = [
    { label: 'mobile', number: params.primaryMobile },
    ...params.additionalNumbers.map((n) => ({ label: n.label, number: n.phoneNumber })),
  ];

  if (params.nativeContactId) {
    try {
      const contact = new Contact(params.nativeContactId);
      await contact.patch({ givenName: params.name, phones });
      return params.nativeContactId;
    } catch (err) {
      console.warn(
        `Failed to update device contact "${params.nativeContactId}"; attempting to recreate:`,
        err
      );
    }
  }

  try {
    const created = await Contact.create({ givenName: params.name, phones });
    return created.id;
  } catch (err) {
    console.warn('Failed to create device contact:', err);
    return null;
  }
}
