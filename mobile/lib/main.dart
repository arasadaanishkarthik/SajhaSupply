import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/services/supabase_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await SupabaseService.initialize();
  } catch (_) {
    // Allow Local Demo Mode backup if Supabase plugin/network is unavailable.
  }
  runApp(const ProviderScope(child: SajhaSupplyApp()));
}
