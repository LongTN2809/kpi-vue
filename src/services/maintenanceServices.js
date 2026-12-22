import { supabase } from '@/lib/supabase'
export const maintenanceServices = {
    async getAllFolders() {
        const { data, error } = await supabase
            .from('maintenance_folders')
            .select('id, name, parent_id')

        if (error) throw error
        return data
    },

    async getAllForms() {
        const { data, error } = await supabase
            .from('maintenance_forms')
            .select('*')

        if (error) throw error

        return data
    },

    async getFormQuestions(formId) {
        const { data, error } = await supabase
            .from('form_questions')
            .select('id, step_order, question_title, description, answer_type, options')
            .eq('form_id', formId)
            .order('step_order', { ascending: true })

        if (error) throw error
        return data
    },

    async createForm(form) {
        const { data, error } = await supabase
            .from('maintenance_forms')
            .insert(form)
            .select('id')
            .single()

        if (error) throw error
        return data
    },

    async createFormQuestions(questions) {
        const { error } = await supabase
            .from('form_questions')
            .insert(questions)

        if (error) throw error
    },
}