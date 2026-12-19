import { createClient } from '@/lib/supabase/server';
import type {
    Template,
    TemplateFilters,
    TemplateMetadata,
    TemplateCategory,
} from '@craft/types';

const ALLOWED_REPOSITORY_PROTOCOLS = new Set(['https:', 'http:']);
const ALLOWED_IMAGE_PROTOCOLS = new Set(['https:', 'http:']);
const MAX_URL_LENGTH = 2048;

export class TemplateService {
    /**
     * List all templates with optional filtering
     */
    async listTemplates(filters?: TemplateFilters): Promise<Template[]> {
        const supabase = createClient();

        let query = supabase
            .from('templates')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false });

        // Apply category filter
        if (filters?.category) {
            query = query.eq('category', filters.category);
        }

        // Apply blockchain type filter
        if (filters?.blockchainType) {
            query = query.eq('blockchain_type', filters.blockchainType);
        }

        // Apply search filter
        if (filters?.search) {
            query = query.or(
                `name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`
            );
        }

        const { data, error } = await query;

        if (error) {
            throw new Error('Failed to list templates');
        }

        return (data || []).map((row) => this.mapDatabaseToTemplate(row));
    }

    /**
     * Get a single template by ID
     */
    async getTemplate(templateId: string): Promise<Template> {
        const supabase = createClient();

        const { data, error } = await supabase
            .from('templates')
            .select('*')
            .eq('id', templateId)
            .eq('is_active', true)
            .single();

        if (error) {
            throw new Error('Failed to get template');
        }

        if (!data) {
            throw new Error('Template not found');
        }

        return this.mapDatabaseToTemplate(data);
    }

    /**
     * Get template metadata including usage statistics
     */
    async getTemplateMetadata(templateId: string): Promise<TemplateMetadata> {
        const supabase = createClient();

        // Get template
        const { data: template, error: templateError } = await supabase
            .from('templates')
            .select('id, name, created_at, updated_at')
            .eq('id', templateId)
            .single();

        if (templateError || !template) {
            throw new Error('Template not found');
        }

        // Get deployment count
        const { count } = await supabase
            .from('deployments')
            .select('*', { count: 'exact', head: true })
            .eq('template_id', templateId);

        return {
            id: template.id,
            name: template.name,
            version: '1.0.0', // TODO: Add versioning
            lastUpdated: new Date(template.updated_at),
            totalDeployments: count || 0,
        };
    }

    /**
     * Normalize and validate a canonical URL.
     * Rejects empty, malformed, oversized, and unsafe-scheme values.
     */
    normalizeCanonicalUrl(
        value: unknown,
        options: { allowedProtocols: Set<string>; required: boolean }
    ): string {
        if (value === null || value === undefined) {
            if (options.required) {
                throw new Error('Invalid canonical URL');
            }
            return '';
        }

        if (typeof value !== 'string') {
            throw new Error('Invalid canonical URL');
        }

        const trimmed = value.trim();
        if (!trimmed) {
            if (options.required) {
                throw new Error('Invalid canonical URL');
            }
            return '';
        }

        if (trimmed.length > MAX_URL_LENGTH) {
            throw new Error('Invalid canonical URL');
        }

        let parsed: URL;
        try {
            parsed = new URL(trimmed);
        } catch {
            throw new Error('Invalid canonical URL');
        }

        if (!options.allowedProtocols.has(parsed.protocol)) {
            throw new Error('Invalid canonical URL');
        }

        if (!parsed.hostname) {
            throw new Error('Invalid canonical URL');
        }

        // Drop credentials and fragments; keep a deterministic canonical form.
        parsed.username = '';
        parsed.password = '';
        parsed.hash = '';

        return parsed.toString();
    }

    /**
     * Map database row to Template type
     */
    private mapDatabaseToTemplate(data: any): Template {
        const schema = data.customization_schema;

        const baseRepositoryUrl = this.normalizeCanonicalUrl(
            data.base_repository_url,
            { allowedProtocols: ALLOWED_REPOSITORY_PROTOCOLS, required: true }
        );

        const previewImageUrl = this.normalizeCanonicalUrl(
            data.preview_image_url,
            { allowedProtocols: ALLOWED_IMAGE_PROTOCOLS, required: false }
        );

        return {
            id: data.id,
            name: data.name,
            description: data.description || '',
            category: data.category as TemplateCategory,
            blockchainType: 'stellar',
            baseRepositoryUrl,
            previewImageUrl,
            features: this.extractFeatures(schema),
            customizationSchema: schema,
            isActive: data.is_active,
            createdAt: new Date(data.created_at),
        };
    }

    /**
     * Extract features from customization schema
     */
    private extractFeatures(schema: any): Array<{
        id: string;
        name: string;
        description: string;
        enabled: boolean;
        configurable: boolean;
    }> {
        const features: any[] = [];

        if (schema.features) {
            Object.entries(schema.features).forEach(([key, value]: [string, any]) => {
                features.push({
                    id: key,
                    name: this.formatFeatureName(key),
                    description: `Enable ${this.formatFeatureName(key).toLowerCase()}`,
                    enabled: value.default || false,
                    configurable: true,
                });
            });
        }

        return features;
    }

    /**
     * Format feature key to readable name
     */
    private formatFeatureName(key: string): string {
        return key
            .replace(/^enable/, '')
            .replace(/([A-Z])/g, ' $1')
            .trim();
    }
}

// Export singleton instance
export const templateService = new TemplateService();
