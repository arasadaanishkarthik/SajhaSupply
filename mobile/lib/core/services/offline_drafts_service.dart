import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class OfflineDraftsService {
  static const String _storageKey = 'sajha_offline_product_drafts';

  Future<List<Map<String, dynamic>>> loadDrafts() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_storageKey);
    if (raw == null || raw.isEmpty) return [];
    final decoded = jsonDecode(raw);
    if (decoded is! List) return [];
    return decoded
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<void> saveDraft(Map<String, dynamic> draft) async {
    final drafts = await loadDrafts();
    final id = draft['draftId'] ?? DateTime.now().millisecondsSinceEpoch.toString();
    final entry = <String, dynamic>{
      ...draft,
      'draftId': id,
      'savedAt': DateTime.now().toIso8601String(),
    };
    final existingIdx = drafts.indexWhere((d) => d['draftId'] == id);
    if (existingIdx >= 0) {
      drafts[existingIdx] = entry;
    } else {
      drafts.insert(0, entry);
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, jsonEncode(drafts));
  }

  Future<void> removeDraft(String draftId) async {
    final drafts = await loadDrafts();
    drafts.removeWhere((d) => d['draftId'] == draftId);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, jsonEncode(drafts));
  }

  Future<int> syncDrafts(
    Future<void> Function(Map<String, dynamic> payload, String? imagePath) onPublish,
  ) async {
    final drafts = await loadDrafts();
    int synced = 0;
    for (final draft in drafts) {
      final payload = Map<String, dynamic>.from(draft)
        ..remove('draftId')
        ..remove('savedAt')
        ..remove('localImagePath');
      final imagePath = draft['localImagePath'] as String?;
      await onPublish(payload, imagePath);
      await removeDraft('${draft['draftId']}');
      synced++;
    }
    return synced;
  }
}

