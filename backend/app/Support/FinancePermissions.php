<?php

namespace App\Support;

/**
 * Permission keys: finance.<resource>.<action>
 * Actions: view, create, update, delete, approve, export.
 * finance.safes.view_all lets a user operate every safe (Finance Manager).
 * finance.view keeps the existing main-tab gate.
 */
class FinancePermissions
{
    public const RESOURCES = [
        'dashboard',
        'safes',
        'safe_transactions',
        'safe_transfers',
        'safe_closing',
        'receipts',
        'payments',
        'expenses',
        'expense_categories',
        'invoices',
        'customer_accounts',
        'supplier_accounts',
        'cheques',
        'reports',
        'settings',
        'audit_log',
    ];

    public const ACTIONS = ['view', 'create', 'update', 'delete', 'approve', 'export'];

    public static function all(): array
    {
        $keys = ['finance.view', 'finance.safes.view_all'];
        foreach (self::RESOURCES as $resource) {
            foreach (self::ACTIONS as $action) {
                $keys[] = "finance.{$resource}.{$action}";
            }
        }

        return array_values(array_unique($keys));
    }

    /**
     * Finance staff: operate assigned safes, no delete, no approve, no settings, no export.
     */
    public static function staff(): array
    {
        $view = [
            'dashboard', 'safes', 'safe_transactions', 'safe_transfers', 'safe_closing',
            'receipts', 'payments', 'expenses', 'expense_categories', 'invoices',
            'customer_accounts', 'supplier_accounts', 'cheques', 'reports', 'audit_log',
        ];
        $create = [
            'safe_transactions', 'safe_transfers', 'safe_closing', 'receipts',
            'payments', 'expenses', 'invoices', 'cheques',
        ];
        $updateDrafts = ['receipts', 'payments', 'expenses', 'cheques', 'safe_transactions'];

        $keys = ['finance.view'];
        foreach ($view as $resource) {
            $keys[] = "finance.{$resource}.view";
        }
        foreach ($create as $resource) {
            $keys[] = "finance.{$resource}.create";
        }
        foreach ($updateDrafts as $resource) {
            $keys[] = "finance.{$resource}.update";
        }

        return $keys;
    }

    public static function manager(): array
    {
        return self::all();
    }
}
