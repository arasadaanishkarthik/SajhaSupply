import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/validators.dart';
import '../../core/widgets.dart';

final mySupportTicketsProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
      return ref.read(platformRepositoryProvider).fetchMySupportTickets();
    });

final adminSupportTicketsProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
      return ref.read(platformRepositoryProvider).fetchAdminSupportTickets();
    });

class SupportTicketsScreen extends ConsumerStatefulWidget {
  const SupportTicketsScreen({super.key, this.moderatorMode = false});
  final bool moderatorMode;

  @override
  ConsumerState<SupportTicketsScreen> createState() =>
      _SupportTicketsScreenState();
}

class _SupportTicketsScreenState extends ConsumerState<SupportTicketsScreen> {
  Future<void> _showCreateTicketDialog() async {
    final formKey = GlobalKey<FormState>();
    final subjectCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    String category = 'order';

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('New Support Ticket'),
          content: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SajhaTextField(
                    controller: subjectCtrl,
                    label: 'Subject',
                    validator: (v) =>
                        AppValidators.requiredField(v, label: 'Subject'),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: category,
                    decoration: const InputDecoration(labelText: 'Category'),
                    items: const [
                      DropdownMenuItem(value: 'order', child: Text('Order')),
                      DropdownMenuItem(
                        value: 'delivery',
                        child: Text('Delivery'),
                      ),
                      DropdownMenuItem(
                        value: 'payment',
                        child: Text('Payment'),
                      ),
                      DropdownMenuItem(
                        value: 'account',
                        child: Text('Account'),
                      ),
                      DropdownMenuItem(value: 'other', child: Text('Other')),
                    ],
                    onChanged: (v) =>
                        setDialogState(() => category = v ?? 'other'),
                  ),
                  const SizedBox(height: 12),
                  SajhaTextField(
                    controller: descCtrl,
                    label: 'Description',
                    maxLines: 3,
                    validator: (v) =>
                        AppValidators.minLength(v, 10, label: 'Description'),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                if (formKey.currentState?.validate() == true) {
                  Navigator.pop(ctx, true);
                }
              },
              child: const Text('Submit'),
            ),
          ],
        ),
      ),
    );

    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .createSupportTicket(
              subject: subjectCtrl.text.trim(),
              category: category,
              description: descCtrl.text.trim(),
            );
        ref.invalidate(mySupportTicketsProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Support ticket submitted')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    subjectCtrl.dispose();
    descCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final provider = widget.moderatorMode
        ? adminSupportTicketsProvider
        : mySupportTicketsProvider;
    final async = ref.watch(provider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: widget.moderatorMode ? 'Support Tickets Queue' : 'Support Helpdesk',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(provider),
          ),
        ],
      ),
      floatingActionButton: widget.moderatorMode
          ? null
          : FloatingActionButton.extended(
              onPressed: _showCreateTicketDialog,
              icon: const Icon(Icons.add),
              label: const Text('New Ticket'),
            ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(provider),
        ),
        data: (tickets) {
          if (tickets.isEmpty) {
            return EmptyView(
              icon: Icons.support_agent_outlined,
              title: 'No support tickets',
              subtitle: widget.moderatorMode
                  ? 'All user support tickets have been handled.'
                  : 'Need help with an order or account? Create a ticket.',
              action: widget.moderatorMode
                  ? null
                  : SajhaButton(
                      label: 'Create Ticket',
                      fullWidth: false,
                      onPressed: _showCreateTicketDialog,
                    ),
            );
          }

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(provider),
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.lg,
                AppSpacing.lg,
                88,
              ),
              itemCount: tickets.length,
              separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (context, i) {
                final t = tickets[i];
                final id = (t['_id'] ?? t['id'] ?? '').toString();
                final status = (t['status'] ?? 'open').toString();
                return SajhaCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              (t['subject'] ?? 'Support Ticket').toString(),
                              style: Theme.of(context).textTheme.titleSmall,
                            ),
                          ),
                          StatusBadge(status: status),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        (t['description'] ?? '').toString(),
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      if (widget.moderatorMode && status != 'resolved') ...[
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: SajhaButton(
                                label: 'In Progress',
                                variant: SajhaButtonVariant.outline,
                                onPressed: () async {
                                  try {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .updateAdminSupportTicket(
                                          id,
                                          'in_progress',
                                        );
                                    ref.invalidate(provider);
                                  } catch (e) {
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(
                                        context,
                                      ).showSnackBar(
                                        SnackBar(content: Text(apiMessage(e))),
                                      );
                                    }
                                  }
                                },
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: SajhaButton(
                                label: 'Resolve',
                                onPressed: () async {
                                  try {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .updateAdminSupportTicket(
                                          id,
                                          'resolved',
                                        );
                                    ref.invalidate(provider);
                                  } catch (e) {
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(
                                        context,
                                      ).showSnackBar(
                                        SnackBar(content: Text(apiMessage(e))),
                                      );
                                    }
                                  }
                                },
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}
